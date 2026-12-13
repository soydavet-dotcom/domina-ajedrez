import { chromium, expect } from '@playwright/test';
import { Chess } from 'chessops/chess';
import { parseFen } from 'chessops/fen';
import { parseSan } from 'chessops/san';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const input = process.argv[2];
if (!input) throw new Error('Uso: npm run deploy:verify -- URL_REAL [--local]');
const url = new URL(input);
const local =
  process.argv.includes('--local') &&
  ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
if (
  (!local && url.protocol !== 'https:') ||
  url.username ||
  url.password ||
  url.search ||
  url.hash ||
  url.pathname !== '/'
)
  throw new Error(
    'Usa el origen HTTPS real, sin credenciales, parámetros ni rutas. --local admite loopback HTTP.',
  );
let server;
let browser;
const report = {
  requestedUrl: url.href,
  published: false,
  checks: [],
  engineVersion: null,
  variant: null,
  bestmove: null,
};
const application = JSON.parse(
  await readFile(new URL('../package.json', import.meta.url), 'utf8'),
).version;
try {
  if (local) {
    const { preview } = await import('vite');
    server = await preview({
      preview: { host: url.hostname, port: Number(url.port), strictPort: true },
    });
  }
  browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  });
  const page = await browser.newPage({ baseURL: url.href });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const document = await page.goto('/', {
    waitUntil: 'domcontentloaded',
    timeout: 60_000,
  });
  expect(document?.ok()).toBe(true);
  expect(new URL(page.url()).origin).toBe(url.origin);
  const versionResponse = await page.request.get('/version.json');
  expect(versionResponse.ok(), 'La publicación debe incluir version.json').toBe(
    true,
  );
  const publishedVersion = await versionResponse.json();
  expect(
    publishedVersion.application,
    'Versión publicada de la aplicación',
  ).toBe(application);
  report.applicationVersion = publishedVersion.application;
  await expect(page.locator('.app-footer')).toContainText(`v${application}`);
  const sourcesPage = await page.request.get('/sources/index.html');
  expect(
    sourcesPage.ok(),
    'Acceso público a las fuentes correspondientes',
  ).toBe(true);
  const sourceManifestResponse = await page.request.get(
    '/sources/manifest.json',
  );
  expect(sourceManifestResponse.ok()).toBe(true);
  const sourceManifest = await sourceManifestResponse.json();
  expect(sourceManifest.application).toBe(application);
  for (const file of sourceManifest.files) {
    const source = await page.request.head(`/sources/${file.name}`);
    expect(source.ok(), file.name).toBe(true);
    if (
      source.headers()['content-length'] &&
      !source.headers()['content-encoding']
    )
      expect(Number(source.headers()['content-length'])).toBe(file.bytes);
  }
  report.checks.push(
    'Versión de aplicación y acceso a fuentes/redes correspondientes',
  );
  expect(document.headers()['cross-origin-opener-policy']).toBe('same-origin');
  expect(document.headers()['cross-origin-embedder-policy']).toBe(
    'require-corp',
  );
  await expect(
    page.getByRole('heading', { name: 'DÓMINA | AJEDREZ', exact: true }),
  ).toBeVisible();
  const capabilities = await page.evaluate(() => {
    const wasm =
      typeof WebAssembly === 'object' &&
      WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]));
    const sab = typeof SharedArrayBuffer === 'function';
    return {
      wasm,
      sab,
      isolated: crossOriginIsolated,
      sharedMemory:
        wasm &&
        sab &&
        new WebAssembly.Memory({ initial: 1, maximum: 1, shared: true })
          .buffer instanceof SharedArrayBuffer,
    };
  });
  expect(capabilities).toEqual({
    wasm: true,
    sab: true,
    isolated: true,
    sharedMemory: true,
  });
  report.checks.push(
    'HTTPS/origen y aislamiento COOP/COEP/SAB/WASM compartido',
  );
  const manifestResponse = await page.request.get('/engine-manifest.json');
  expect(manifestResponse.ok()).toBe(true);
  expect(manifestResponse.headers()['cache-control']).not.toContain(
    'immutable',
  );
  const manifest = await manifestResponse.json();
  expect(manifest.version).toBe('19.0.2');
  expect(manifest.directory).toMatch(/^19\.0\.2-[a-f0-9]{16}$/);
  for (const [name, metadata] of Object.entries(manifest.files)) {
    const asset = await page.request.head(
      `/engine/${manifest.directory}/${name}`,
    );
    expect(asset.ok(), name).toBe(true);
    expect(asset.headers()['content-type']).toContain(
      name.endsWith('.wasm') ? 'application/wasm' : 'javascript',
    );
    expect(asset.headers()['cache-control']).toContain('immutable');
    expect(asset.headers()['cache-control']).toContain('max-age=31536000');
    expect(metadata.bytes).toBeGreaterThan(0);
    if (
      asset.headers()['content-length'] &&
      !asset.headers()['content-encoding']
    )
      expect(Number(asset.headers()['content-length'])).toBe(metadata.bytes);
  }
  report.engineVersion = manifest.version;
  report.checks.push('Rutas, seis JS/WASM, MIME, caché versionada y tamaños');
  const workers = [];
  page.on('worker', (worker) => workers.push(worker.url()));
  await page
    .getByRole('button', { name: 'Analizar posición', exact: true })
    .click();
  await page
    .getByLabel('Límite del motor', { exact: true })
    .selectOption('depth');
  await page.getByLabel('Profundidad objetivo', { exact: true }).fill('8');
  await page
    .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
    .click();
  await expect(page.locator('.engine-best')).toBeVisible({ timeout: 180_000 });
  report.variant = await page.locator('.engine-state h3').innerText();
  expect(report.variant).toContain('Full NNUE · multihilo');
  expect(
    workers.some((worker) => {
      const runtime = new URL(worker);
      const engine = runtime.searchParams.get('engine');
      return (
        runtime.origin === url.origin &&
        /\/engineRuntime\.worker-[\w-]+\.js$/.test(runtime.pathname) &&
        engine ===
          new URL(`/engine/${manifest.directory}/stockfish-19.js`, url).href
      );
    }),
  ).toBe(true);
  expect(workers.some((worker) => worker.includes('lite'))).toBe(false);
  const fen = await page
    .getByLabel('FEN de la posición actual', { exact: true })
    .inputValue();
  const chess = Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
  const best = await page.locator('.engine-best').innerText();
  const san = best
    .split(' · ')[0]
    .replace(/^Mejor jugada:\s*\d+\.(?:\.\.)?\s*/, '');
  const move = parseSan(chess, san);
  expect(move && chess.isLegal(move)).toBeTruthy();
  report.bestmove = san;
  report.checks.push(
    'Búsqueda NNUE Full multihilo real y mejor jugada legal según Chessops',
  );
  await mkdir('test-results/deployment', { recursive: true });
  await page.screenshot({
    path: 'test-results/deployment/desktop.png',
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: 'test-results/deployment/mobile.png',
    fullPage: true,
  });
  await page
    .getByRole('button', { name: 'Liberar motor', exact: true })
    .click();
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor sin cargar',
  );
  expect(errors).toEqual([]);
  report.checks.push('Vista móvil, consola y liberación');
  report.published = !local;
  console.log(
    local
      ? 'Build local verificado; esto NO confirma una publicación.'
      : `Publicación verificada mediante navegador: ${url.href}`,
  );
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
  console.error(report.error);
} finally {
  report.verifiedAt = new Date().toISOString();
  await mkdir('test-results/deployment', { recursive: true });
  await writeFile(
    'test-results/deployment/report.json',
    JSON.stringify(report, null, 2) + '\n',
  );
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
}
