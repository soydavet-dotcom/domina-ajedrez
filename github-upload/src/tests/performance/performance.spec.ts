import { expect, test, type Browser, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
async function memory(browser: Browser) {
  if (browser.browserType().name() !== 'chromium')
    return {
      available: false,
      reason: 'Sin API CDP de procesos para este motor',
    };
  const session = await browser.newBrowserCDPSession();
  try {
    const processes = await session.send('SystemInfo.getProcessInfo');
    const ids = processes.processInfo
      .map((p) => p.id)
      .filter(Number.isSafeInteger);
    const raw = execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-Command',
        `Get-Process -Id ${ids.join(',')} -ErrorAction SilentlyContinue | Select-Object Id,WorkingSet64,PrivateMemorySize64 | ConvertTo-Json -Compress`,
      ],
      { encoding: 'utf8', windowsHide: true },
    );
    const parsed = JSON.parse(raw);
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    return {
      available: true,
      workingSetBytes: rows.reduce((sum, row) => sum + row.WorkingSet64, 0),
      privateBytes: rows.reduce((sum, row) => sum + row.PrivateMemorySize64, 0),
      processCount: rows.length,
    };
  } catch (error) {
    return { available: false, reason: String(error) };
  } finally {
    await session.detach();
  }
}

async function liveWorkers(page: Page, browser: Browser) {
  if (browser.browserType().name() === 'chromium') {
    const session = await browser.newBrowserCDPSession();
    try {
      const { targetInfos } = await session.send('Target.getTargets');
      return targetInfos.filter(
        (target) =>
          target.type === 'worker' &&
          (target.url.includes('engineRuntime.worker') ||
            target.url.includes('/engine/')),
      ).length;
    } finally {
      await session.detach();
    }
  }
  return page.workers().length;
}

test('auditoría real: carga diferida, Full, progreso, caché, memoria y reutilización', async ({
  page,
  context,
  browser,
}, info) => {
  const requests: { method: string; url: string }[] = [];
  const headers: Record<string, string>[] = [];
  context.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/engine/'))
      requests.push({ method: request.method(), url: request.url() });
  });
  context.on('response', (response) => {
    if (response.url().endsWith('.wasm'))
      void response.allHeaders().then((value) => headers.push(value));
  });
  const workers: string[] = [];
  page.on('worker', (worker) => workers.push(worker.url()));
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: 'Biblioteca', exact: true }),
  ).toBeVisible();
  expect(requests.filter((request) => request.method === 'GET')).toHaveLength(
    0,
  );
  const before = await memory(browser);
  const capabilities = await page.evaluate(() => ({
    isolated: crossOriginIsolated,
    sab: typeof SharedArrayBuffer !== 'undefined',
    cores: navigator.hardwareConcurrency,
    userAgent: navigator.userAgent,
  }));
  await page
    .getByRole('button', { name: 'Analizar posición', exact: true })
    .click();
  await page.getByText('Configuración avanzada', { exact: true }).click();
  await page.getByLabel('Hilos solicitados', { exact: true }).fill('2');
  await page.getByLabel('Memoria Hash (MiB)', { exact: true }).fill('32');
  await page.getByLabel('Perfil de análisis').selectOption('maximum');
  // Slow Chrome/Edge transport makes the official download progress observable without a second fetch.
  const cdp =
    browser.browserType().name() === 'chromium'
      ? await context.newCDPSession(page)
      : null;
  if (cdp) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 15,
      downloadThroughput: 12 * 1024 * 1024,
      uploadThroughput: 12 * 1024 * 1024,
    });
  }
  const started = Date.now();
  await page
    .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
    .click();
  await page
    .getByLabel('Descarga del motor', { exact: true })
    .waitFor({ state: 'visible', timeout: 30000 })
    .catch(() => undefined);
  const progressObserved = await page
    .getByLabel('Progreso de descarga WASM', { exact: true })
    .getAttribute('value', { timeout: 1000 })
    .then((value) => value !== null)
    .catch(() => false);
  await expect(
    page.getByRole('button', { name: 'Jugar mejor movimiento', exact: true }),
  ).toBeEnabled({ timeout: 140000 });
  const initMs = Date.now() - started;
  await expect(
    page.getByRole('heading', { name: /Stockfish 19 Full NNUE/ }),
  ).toBeVisible();
  const during = await memory(browser);
  const mainFrames = await page.evaluate(
    () =>
      new Promise<{ frames: number; maxGapMs: number }>((resolve) => {
        let frames = 0,
          maxGapMs = 0,
          last = performance.now();
        const start = last;
        const step = () => {
          const now = performance.now();
          maxGapMs = Math.max(maxGapMs, now - last);
          last = now;
          frames++;
          if (now - start >= 500) resolve({ frames, maxGapMs });
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
  );
  expect(mainFrames.frames).toBeGreaterThan(2);
  const workerCount = workers.length;
  await page
    .getByRole('button', { name: 'Jugar mejor movimiento', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Jugar mejor movimiento', exact: true }),
  ).toBeEnabled({ timeout: 30000 });
  expect(workers.length).toBe(workerCount);
  const gets = requests.filter(
    (request) => request.method === 'GET' && request.url.endsWith('.wasm'),
  );
  expect(gets).toHaveLength(1);
  expect(gets.some((request) => request.url.includes('lite'))).toBe(false);
  expect(
    headers.some((value) =>
      value['content-type']?.includes('application/wasm'),
    ),
  ).toBe(true);
  expect(
    headers.some((value) => value['cache-control']?.includes('immutable')),
  ).toBe(true);
  const stats = await page.getByLabel('Estadísticas del motor').innerText();
  const variant = await page.locator('.engine-state h3').innerText();
  let resourceSweep: unknown = null;
  if (info.project.name === 'chrome') {
    await page.getByLabel('Hilos solicitados', { exact: true }).fill('4');
    await page.getByLabel('Memoria Hash (MiB)', { exact: true }).fill('128');
    await expect(page.getByLabel('Opciones aplicadas al motor')).toContainText(
      'Threads=4',
      { timeout: 30000 },
    );
    await expect(page.getByLabel('Opciones aplicadas al motor')).toContainText(
      'Hash=128',
      { timeout: 30000 },
    );
    const high = await memory(browser);
    await page.getByLabel('Hilos solicitados', { exact: true }).fill('2');
    await page.getByLabel('Memoria Hash (MiB)', { exact: true }).fill('32');
    await expect(page.getByLabel('Opciones aplicadas al motor')).toContainText(
      'Threads=2',
      { timeout: 30000 },
    );
    await expect(page.getByLabel('Opciones aplicadas al motor')).toContainText(
      'Hash=32',
      { timeout: 30000 },
    );
    const low = await memory(browser);
    resourceSweep = {
      high: { threads: 4, hashMiB: 128, memory: high },
      low: { threads: 2, hashMiB: 32, memory: low },
    };
  }

  await page
    .getByRole('button', { name: 'Detener motor', exact: true })
    .click();
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor preparado',
  );
  await page
    .getByRole('button', { name: 'Liberar motor', exact: true })
    .click();
  await expect
    .poll(() => liveWorkers(page, browser), { timeout: 10000 })
    .toBe(0);
  const released = await memory(browser);
  const report = {
    project: info.project.name,
    browserVersion: browser.version(),
    physicalMobile: false,
    safari: false,
    capabilities,
    variant,
    initMs,
    progressObserved,
    mainFrames,
    before,
    during,
    released,
    stats,
    resourceSweep,
    wasmGets: gets,
    headers,
    workersCreated: workerCount,
  };
  await mkdir('reports/performance', { recursive: true });
  await writeFile(
    `reports/performance/${info.project.name}.json`,
    JSON.stringify(report, null, 2),
  );
  await info.attach('audit', {
    body: JSON.stringify(report, null, 2),
    contentType: 'application/json',
  });
  if (cdp) await cdp.detach();
});

test('descarga en curso cancelable: editor disponible sin cargar alternativas', async ({
  page,
  context,
  browser,
}) => {
  let unblock!: () => void;
  const gate = new Promise<void>((resolve) => {
    unblock = resolve;
  });
  const gets: string[] = [];
  context.on('request', (request) => {
    if (request.method() === 'GET' && request.url().endsWith('.wasm'))
      gets.push(request.url());
  });
  await page.route('**/*.wasm', async (route) => {
    if (route.request().method() === 'GET') await gate;
    await route.continue().catch(() => undefined);
  });
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Analizar posición', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
    .click();
  await expect(
    page.getByLabel('Descarga del motor', { exact: true }),
  ).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: 'Editor', exact: true }).click();
  await page
    .getByRole('button', { name: 'Vaciar tablero', exact: true })
    .click();
  await expect(page.locator('cg-board piece:not(.ghost)')).toHaveCount(0);
  await expect
    .poll(() => liveWorkers(page, browser), { timeout: 10000 })
    .toBe(0);
  unblock();
  expect(gets.filter((url) => url.includes('lite'))).toHaveLength(0);
});
