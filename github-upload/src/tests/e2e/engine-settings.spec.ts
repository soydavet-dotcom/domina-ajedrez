import { expect, test } from '@playwright/test';

test('perfiles, recursos UCI reales, cambio de variante y persistencia', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 });
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 4 });
    const target = window as typeof window & { uciCommands: string[] };
    target.uciCommands = [];
    const original = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (
      message: unknown,
      options?: Transferable[] | StructuredSerializeOptions,
    ) {
      if (typeof message === 'string') target.uciCommands.push(message);
      original.call(
        this,
        message,
        Array.isArray(options) ? { transfer: options } : options,
      );
    };
  });
  const commands = () =>
    page.evaluate(
      () => (window as typeof window & { uciCommands: string[] }).uciCommands,
    );
  const hasCommand = async (command: string) =>
    expect.poll(async () => (await commands()).includes(command)).toBe(true);
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Analizar posición', exact: true })
    .click();
  await expect(page.getByLabel('Perfil de análisis')).toHaveValue('normal');
  await page.getByText('Configuración avanzada', { exact: true }).click();
  await page.getByLabel('Hilos solicitados', { exact: true }).fill('2');
  await page.getByLabel('Memoria Hash (MiB)', { exact: true }).fill('32');
  await page.getByLabel('Perfil de análisis').selectOption('quick');
  await page
    .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
    .click();
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor preparado',
    { timeout: 90_000 },
  );
  for (const command of [
    'go movetime 1000',
    'setoption name Threads value 2',
    'setoption name Hash value 32',
    'setoption name MultiPV value 1',
    'setoption name Skill Level value 20',
    'setoption name UCI_LimitStrength value false',
  ])
    await hasCommand(command);
  expect(
    (await commands()).some((command) => command.includes('UCI_Elo')),
  ).toBe(false);
  await expect(page.getByLabel('Opciones aplicadas al motor')).toContainText(
    'Hash=32',
  );
  const max = Number(
    await page
      .getByLabel('Hilos solicitados', { exact: true })
      .getAttribute('max'),
  );
  expect(max).toBeLessThanOrEqual(4);
  await page
    .getByRole('button', { name: 'Detener motor', exact: true })
    .click();
  for (const [profile, command] of [
    ['normal', 'go movetime 5000'],
    ['deep', 'go movetime 30000'],
    ['maximum', 'go infinite'],
  ] as const) {
    await page.getByLabel('Perfil de análisis').selectOption(profile);
    await page
      .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
      .click();
    await hasCommand(command);
    await page
      .getByRole('button', { name: 'Detener motor', exact: true })
      .click();
    await expect(page.getByLabel('Estado del motor')).toHaveText(
      'Motor preparado',
    );
  }
  await page.getByLabel('Líneas del motor').selectOption('2');
  await page
    .getByLabel('Límite del motor', { exact: true })
    .selectOption('depth');
  await page.getByLabel('Profundidad objetivo', { exact: true }).fill('6');
  await page
    .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
    .click();
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor preparado',
  );
  await hasCommand('setoption name MultiPV value 2');
  await hasCommand('go depth 6');
  await page.getByLabel('Variante del motor').selectOption('lite');
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor sin cargar',
  );
  await page.getByLabel('Perfil de análisis').selectOption('quick');
  await page
    .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
    .click();
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor preparado',
    { timeout: 30_000 },
  );
  await expect(
    page.getByRole('heading', { name: /Stockfish 19 Lite/ }),
  ).toBeVisible();
  await expect(page.getByLabel('Opciones aplicadas al motor')).toContainText(
    'Threads=1',
  );
  await expect(page.locator('.engine-notices')).toContainText(
    'selección explícita',
  );
  await page.screenshot({
    path: 'test-results/engine-settings-desktop.png',
    fullPage: true,
  });
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Análisis de posición', exact: true }),
  ).toBeVisible();
  await page.getByText('Configuración avanzada', { exact: true }).click();
  await expect(page.getByLabel('Variante del motor')).toHaveValue('lite');
  await expect(page.getByLabel('Perfil de análisis')).toHaveValue('quick');
  await expect(
    page.getByLabel('Memoria Hash (MiB)', { exact: true }),
  ).toHaveValue('32');
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor sin cargar',
  );
});

test('presupuesto y avisos móviles; almacenamiento bloqueado no impide analizar', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 });
    Object.defineProperty(navigator, 'deviceMemory', { get: () => 2 });
    Storage.prototype.setItem = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
  });
  const page = await context.newPage();
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Analizar posición', exact: true })
    .click();
  await expect(page.getByRole('note')).toContainText('batería');
  await expect(page.getByRole('alert')).toContainText(
    'guardar las preferencias',
  );
  await page.getByText('Configuración avanzada', { exact: true }).click();
  await expect(
    page.getByLabel('Hilos solicitados', { exact: true }),
  ).toHaveValue('1');
  await expect(
    page.getByLabel('Memoria Hash (MiB)', { exact: true }),
  ).toHaveValue('32');
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: 'test-results/engine-settings-mobile.png',
    fullPage: true,
  });
  await context.close();
});
