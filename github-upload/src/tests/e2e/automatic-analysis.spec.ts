import { expect, test } from '@playwright/test';
import { Chess } from 'chessops/chess';
import { makeFen, parseFen } from 'chessops/fen';
import { parseSan } from 'chessops/san';

test('sesiones, navegación rápida, mejor jugada y responsividad con Full multihilo', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
    const target = window as typeof window & {
      uciTrace: { direction: string; line: string }[];
    };
    target.uciTrace = [];
    const Original = window.Worker;
    window.Worker = class extends Original {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', (event) => {
          if (typeof event.data === 'string')
            target.uciTrace.push({ direction: 'in', line: event.data });
        });
      }
      override postMessage(
        message: unknown,
        options?: Transferable[] | StructuredSerializeOptions,
      ) {
        if (typeof message === 'string')
          target.uciTrace.push({ direction: 'out', line: message });
        super.postMessage(
          message,
          Array.isArray(options) ? { transfer: options } : options,
        );
      }
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await page
    .getByLabel('Texto FEN, PGN o ASCII', { exact: true })
    .fill('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *');
  await page
    .getByRole('button', { name: 'Validar contenido', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Importar posición', exact: true })
    .click();
  await page.getByLabel('Perfil de análisis').selectOption('maximum');
  await page
    .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
    .click();
  const panel = page.locator('.engine-state');
  const play = page.getByRole('button', {
    name: 'Jugar mejor movimiento',
    exact: true,
  });
  await expect(play).toBeEnabled({ timeout: 90_000 });
  await expect(
    page.getByRole('heading', { name: 'Stockfish 19 Full NNUE · multihilo' }),
  ).toBeVisible();
  await expect(page.locator('.engine-state')).toContainText('4 hilos');
  const session = await panel.getAttribute('data-session-id');
  // Several choices within the 200 ms debounce must yield only the final position command.
  await page.evaluate(() => {
    (window as typeof window & { uciTrace: unknown[] }).uciTrace = [];
  });
  const selector = page.getByLabel('Posición PGN', { exact: true });
  await selector.selectOption('1');
  await selector.selectOption('2');
  await selector.selectOption('3');
  const fen = page.getByLabel('FEN de la posición actual', { exact: true });
  const selectedFen = await fen.inputValue();
  await expect(play).toBeEnabled({ timeout: 30_000 });
  expect(await panel.getAttribute('data-session-id')).not.toBe(session);
  await expect(panel).toHaveAttribute('data-result-fen', selectedFen);
  const trace = await page.evaluate(
    () =>
      (
        window as typeof window & {
          uciTrace: { direction: string; line: string }[];
        }
      ).uciTrace,
  );
  const positions = trace.filter(
    (item) => item.direction === 'out' && item.line.startsWith('position '),
  );
  expect(positions.map((item) => item.line)).toEqual([
    'position startpos moves e2e4 e7e5 g1f3',
  ]);
  const stop = trace.findIndex(
    (item) => item.direction === 'out' && item.line === 'stop',
  );
  const oldBest = trace.findIndex(
    (item, index) =>
      index > stop &&
      item.direction === 'in' &&
      item.line.startsWith('bestmove '),
  );
  const ready = trace.findIndex(
    (item, index) =>
      index > oldBest && item.direction === 'in' && item.line === 'readyok',
  );
  const position = trace.findIndex(
    (item) => item.direction === 'out' && item.line.startsWith('position '),
  );
  expect(stop).toBeGreaterThanOrEqual(0);
  expect(oldBest).toBeGreaterThan(stop);
  expect(ready).toBeGreaterThan(oldBest);
  expect(position).toBeGreaterThan(ready);
  // Main-thread animation frames and UI input remain live during the real 4-thread search.
  const frames = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let count = 0;
        const start = performance.now();
        const frame = () => {
          count++;
          if (performance.now() - start > 400) resolve(count);
          else requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }),
  );
  expect(frames).toBeGreaterThan(2);
  await page
    .getByRole('button', { name: 'Girar tablero', exact: true })
    .click();
  await expect(
    page.getByRole('group', {
      name: 'Tablero de análisis. Negras abajo.',
      exact: true,
    }),
  ).toBeVisible();
  // Freeze the real recommendation for a deterministic legality comparison.
  await page
    .getByRole('button', { name: 'Detener motor', exact: true })
    .click();
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor preparado',
  );
  const bestText = await page.locator('.engine-best').innerText();
  const san = bestText
    .split('Mejor jugada: ')[1]
    .split(' · ')[0]
    .replace(/^\d+\.{1,3}\s*/, '');
  const pos = Chess.fromSetup(parseFen(selectedFen).unwrap()).unwrap();
  const move = parseSan(pos, san);
  expect(move && pos.isLegal(move)).toBeTruthy();
  await play.click();
  await expect(fen).not.toHaveValue(selectedFen);
  await expect(play).toBeDisabled();
  await expect(page.locator('.engine-best')).toHaveCount(0);
  // Disabled automatic mode only starts manually and never follows history changes.
  await page.getByLabel('Análisis automático', { exact: true }).uncheck();
  await page
    .getByLabel('Límite del motor', { exact: true })
    .selectOption('depth');
  await page.getByLabel('Profundidad objetivo', { exact: true }).fill('6');
  await page
    .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
    .click();
  await expect(play).toBeEnabled({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Inicio', exact: true }).click();
  await expect(play).toBeDisabled();
  await expect(page.locator('.engine-line')).toHaveCount(0);
  await page.evaluate(() => {
    (window as typeof window & { uciTrace: unknown[] }).uciTrace = [];
  });
  // Let debounce windows elapse via observable browser frames, without synthetic engine results.
  await page.evaluate(
    () => new Promise<void>((resolve) => setTimeout(resolve, 450)),
  );
  expect(
    (
      await page.evaluate(
        () =>
          (window as typeof window & { uciTrace: { line: string }[] }).uciTrace,
      )
    ).some((item) => item.line.startsWith('go ')),
  ).toBe(false);
  await page
    .getByRole('button', { name: 'Liberar motor', exact: true })
    .click();
});

test('reproduce una PV real por pasos y cancela al navegar', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Analizar posición', exact: true })
    .click();
  await page
    .getByLabel('Límite del motor', { exact: true })
    .selectOption('depth');
  await page.getByLabel('Profundidad objetivo', { exact: true }).fill('9');
  await page
    .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
    .click();
  const replay = page.getByRole('button', {
    name: 'Reproducir variante principal',
    exact: true,
  });
  await expect(replay).toBeEnabled({ timeout: 90_000 });
  await page
    .getByRole('button', { name: 'Detener motor', exact: true })
    .click();
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor preparado',
  );
  const fen = page.getByLabel('FEN de la posición actual', { exact: true });
  const initial = await fen.inputValue();
  const line = await page
    .locator('.engine-line')
    .first()
    .locator('.pv-moves button')
    .allTextContents();
  expect(line.length).toBeGreaterThanOrEqual(3);
  const expected = Chess.fromSetup(parseFen(initial).unwrap()).unwrap();
  const expectedPositions = line.slice(0, 2).map((label) => {
    const move = parseSan(expected, label.replace(/^\d+\.{1,3}\s*/, ''));
    expect(move && expected.isLegal(move)).toBeTruthy();
    expected.play(move!);
    return makeFen(expected.toSetup()).split(' ').slice(0, 2);
  });
  await replay.click();
  await expect(
    page.getByRole('button', { name: /Detener reproducción/ }),
  ).toBeVisible();
  await expect(fen).not.toHaveValue(initial, { timeout: 3000 });
  const first = await fen.inputValue();
  expect(first.split(' ').slice(0, 2)).toEqual(expectedPositions[0]);
  await expect(fen).not.toHaveValue(first, { timeout: 3000 });
  expect((await fen.inputValue()).split(' ').slice(0, 2)).toEqual(
    expectedPositions[1],
  );
  await page.getByRole('button', { name: 'Inicio', exact: true }).click();
  await expect(fen).toHaveValue(initial);
  await expect(
    page.getByRole('button', { name: /Detener reproducción/ }),
  ).toHaveCount(0);
  await page.evaluate(
    () => new Promise<void>((resolve) => setTimeout(resolve, 1100)),
  );
  await expect(fen).toHaveValue(initial);
  await expect(
    page.getByRole('button', { name: 'Jugar mejor movimiento', exact: true }),
  ).toBeDisabled();
});
