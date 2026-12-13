import { expect, test } from '@playwright/test';
import { Chess } from 'chessops/chess';
import { parseFen } from 'chessops/fen';
import { parseUci } from 'chessops/util';

test.describe('Stockfish real en Web Worker', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(180_000);
  for (const variant of ['full-multi', 'full-single', 'lite-single'] as const) {
    test(`ejecuta ${variant} y devuelve jugadas legales`, async ({ page }) => {
      if (variant !== 'full-multi')
        await page.route('**/engine/**/stockfish-19.js', (route) =>
          route.abort(),
        );
      if (variant === 'lite-single')
        await page.route('**/engine/**/stockfish-19-single.js', (route) =>
          route.abort(),
        );
      await page.goto('/');
      const data = await page.evaluate(async () => {
        const path = '/src/services/StockfishEngine.ts';
        const { StockfishEngine, detectEngineCapabilities } = await import(
          /* @vite-ignore */ path
        );
        const engine = new StockfishEngine();
        const capabilities = detectEngineCapabilities();
        const states: string[] = [];
        engine.subscribe((snapshot: { phase: string }) =>
          states.push(snapshot.phase),
        );
        const results = [];
        const options = { threads: 2, hashMb: 32, multiPv: 2 };
        results.push(
          await engine.analyse({
            position: { type: 'startpos' },
            limit: { type: 'depth', depth: 7 },
            options,
          }),
        );
        results.push(
          await engine.analyse({
            position: { type: 'fen', fen: '7k/8/5KQ1/8/8/8/8/8 w - - 0 1' },
            limit: { type: 'movetime', milliseconds: 200 },
            options,
          }),
        );
        results.push(
          await engine.analyse({
            position: {
              type: 'startpos',
              moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'e1g1'],
            },
            limit: { type: 'depth', depth: 6 },
            options,
          }),
        );
        const search = engine.analyse({
          position: { type: 'startpos' },
          limit: { type: 'infinite' },
          options,
        });
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(
            () => reject(new Error('Sin información real')),
            20_000,
          );
          const unsubscribe = engine.subscribe(
            (snapshot: { phase: string; lines: { depth?: number }[] }) => {
              if (
                snapshot.phase === 'analyzing' &&
                snapshot.lines.some((line) => (line.depth ?? 0) >= 4)
              ) {
                clearTimeout(timer);
                queueMicrotask(() => {
                  unsubscribe();
                  resolve();
                });
              }
            },
          );
        });
        await engine.stop();
        const stopped = await search;
        await engine.isReady();
        await engine.newGame();
        await engine.setOption('Hash', 16);
        const snapshot = engine.getSnapshot();
        await engine.quit();
        return {
          capabilities,
          results,
          stopped,
          states,
          snapshot,
          final: engine.getSnapshot().phase,
        };
      });
      expect(data.capabilities.isolated).toBe(true);
      expect(data.capabilities.sharedMemory).toBe(true);
      expect(data.snapshot.variant).toBe(variant);
      expect(data.snapshot.name).toContain('Stockfish 19');
      expect(data.snapshot.notices.length).toBe(
        variant === 'full-multi' ? 0 : variant === 'full-single' ? 1 : 3,
      );
      for (const result of [...data.results, data.stopped]) {
        const chess = Chess.fromSetup(parseFen(result.fen).unwrap()).unwrap();
        const move = parseUci(result.bestmove!);
        expect(move && chess.isLegal(move)).toBeTruthy();
      }
      const mate = Chess.fromSetup(
        parseFen(data.results[1].fen).unwrap(),
      ).unwrap();
      mate.play(parseUci(data.results[1].bestmove!)!);
      expect(mate.isCheckmate()).toBe(true);
      expect(data.stopped.cancelled).toBe(true);
      expect(data.states).toEqual(
        expect.arrayContaining([
          'checking',
          'loading',
          'initializing',
          'analyzing',
          'stopping',
          'ready',
          'disposed',
        ]),
      );
      expect(data.final).toBe('disposed');
    });
  }

  test('sin aislamiento conserva Full y anuncia un hilo', async ({ page }) => {
    await page.route('**/127.0.0.1:4174/', async (route) => {
      const response = await route.fetch();
      const headers = response.headers();
      delete headers['cross-origin-opener-policy'];
      delete headers['cross-origin-embedder-policy'];
      await route.fulfill({ response, headers });
    });
    await page.goto('/');
    const result = await page.evaluate(async () => {
      const path = '/src/services/StockfishEngine.ts';
      const { StockfishEngine, detectEngineCapabilities } = await import(
        /* @vite-ignore */ path
      );
      const engine = new StockfishEngine();
      await engine.initialize();
      const snapshot = engine.getSnapshot();
      const capabilities = detectEngineCapabilities();
      await engine.dispose();
      return { snapshot, capabilities };
    });
    expect(result.capabilities.isolated).toBe(false);
    expect(result.snapshot.variant).toBe('full-single');
    expect(result.snapshot.notices[0]).toContain('Full de un hilo');
  });

  test('rechaza MIME WASM incorrecto sin fabricar resultados', async ({
    page,
  }) => {
    await page.route('**/engine/**/*.wasm', (route) =>
      route.fulfill({ status: 200, contentType: 'text/html', body: '' }),
    );
    await page.goto('/');
    const result = await page.evaluate(async () => {
      const path = '/src/services/StockfishEngine.ts';
      const { StockfishEngine } = await import(/* @vite-ignore */ path);
      const engine = new StockfishEngine();
      await engine.initialize().catch(() => undefined);
      const snapshot = engine.getSnapshot();
      await engine.dispose();
      return snapshot;
    });
    expect(result.phase).toBe('error');
    expect(result.notices).toHaveLength(3);
    expect(
      result.notices.every((notice: string) =>
        notice.includes('MIME incorrecto'),
      ),
    ).toBe(true);
    expect(result.lines).toEqual([]);
    expect(result.best).toBeNull();
  });

  test('interfaz: carga diferida, resultados reales, navegación, reutilización y móvil', async ({
    page,
  }) => {
    const workers: string[] = [];
    page.on('worker', (worker) => workers.push(worker.url()));
    await page.goto('/');
    await page
      .getByRole('button', { name: 'Analizar posición', exact: true })
      .click();
    expect(workers).toHaveLength(0);
    await page
      .getByLabel('Límite del motor', { exact: true })
      .selectOption('depth');
    await page.getByLabel('Profundidad objetivo', { exact: true }).fill('7');
    await page
      .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
      .click();
    await expect(page.getByLabel('Estado del motor')).toHaveText(
      'Motor preparado',
      { timeout: 90_000 },
    );
    await expect(
      page.getByRole('heading', { name: 'Stockfish 19 Full NNUE · multihilo' }),
    ).toBeVisible();
    await expect(page.locator('.engine-best')).toContainText('Mejor jugada:');
    await expect(page.getByLabel('Resultados reales del motor')).toContainText(
      'nodos',
    );
    const mainWorkers = workers.filter((url) =>
      url.includes('engineRuntime.worker'),
    ).length;
    const box = await page.locator('cg-board').boundingBox();
    for (const rank of [2, 4])
      await page.locator('cg-board').click({
        position: {
          x: (box!.width * 4.5) / 8,
          y: (box!.height * (8 - rank + 0.5)) / 8,
        },
      });
    await expect(page.getByLabel('Estado del motor')).toHaveText(
      'Motor preparado',
      { timeout: 30_000 },
    );
    await expect(page.locator('.engine-best')).toContainText('1...');
    expect(
      workers.filter((url) => url.includes('engineRuntime.worker')).length,
    ).toBe(mainWorkers);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.engine-best')).toBeVisible();
    // Chessground resizes through ResizeObserver on a later animation frame.
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    await page.screenshot({
      path: 'test-results/engine-mobile.png',
      fullPage: true,
    });
    await page
      .getByRole('button', { name: 'Liberar motor', exact: true })
      .click();
    await expect(page.getByLabel('Estado del motor')).toHaveText(
      'Motor sin cargar',
    );
  });
});
