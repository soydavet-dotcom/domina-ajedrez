import { expect, test, type Page } from '@playwright/test';
import { INITIAL_FEN } from 'chessops/fen';

async function squarePoint(page: Page, key: string, flipped = false) {
  const board = page.locator('cg-board');
  await board.scrollIntoViewIfNeeded();
  const box = await board.boundingBox();
  if (!box) throw new Error('No se encuentra el tablero');
  const file = key.charCodeAt(0) - 97;
  const rank = Number(key[1]) - 1;
  return {
    x: box.x + (((flipped ? 7 - file : file) + 0.5) * box.width) / 8,
    y: box.y + (((flipped ? rank : 7 - rank) + 0.5) * box.height) / 8,
  };
}

async function placeByClick(page: Page, piece: string, key: string) {
  await page.getByRole('button', { name: piece, exact: true }).click();
  const point = await squarePoint(page, key);
  await page.mouse.click(point.x, point.y);
}

test('arrastra las doce piezas, mueve, reemplaza, elimina y recupera cambios', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Vaciar tablero' }).click();
  const fen = page.getByLabel('FEN de la posición actual');
  const pieces = ['Rey', 'Dama', 'Torre', 'Alfil', 'Caballo', 'Peón'];
  let count = 0;
  for (const color of ['blancas', 'negras']) {
    for (const [index, piece] of pieces.entries()) {
      const button = page.getByRole('button', {
        name: `${piece} ${color}`,
        exact: true,
      });
      const source = await button.boundingBox();
      if (!source) throw new Error('No se encuentra la pieza de la paleta');
      const target = await squarePoint(
        page,
        `${'abcdef'[index]}${color === 'blancas' ? 4 : 5}`,
      );
      const before = await fen.inputValue();
      await page.mouse.move(
        source.x + source.width / 2,
        source.y + source.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(target.x, target.y, { steps: 12 });
      await page.mouse.up();
      count++;
      await expect(page.locator('cg-board piece:not(.ghost)')).toHaveCount(
        count,
      );
      await expect(fen).not.toHaveValue(before);
    }
  }

  // Painting replaces an occupied square, including a piece of the same color.
  await placeByClick(page, 'Dama blancas', 'd4');
  await expect(page.locator('cg-board piece:not(.ghost)')).toHaveCount(12);
  await page.getByRole('button', { name: 'Mover piezas', exact: true }).click();
  const from = await squarePoint(page, 'b4');
  const to = await squarePoint(page, 'd4');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator('cg-board piece:not(.ghost)')).toHaveCount(11);

  const beforeDelete = await fen.inputValue();
  const remove = await squarePoint(page, 'c4');
  await page.mouse.click(remove.x, remove.y, { button: 'right' });
  await expect(page.locator('cg-board piece:not(.ghost)')).toHaveCount(10);
  await page.getByRole('button', { name: 'Deshacer', exact: true }).click();
  await expect(fen).toHaveValue(beforeDelete);
  await page.getByRole('button', { name: 'Rehacer', exact: true }).click();
  await expect(page.locator('cg-board piece:not(.ghost)')).toHaveCount(10);

  const offBoard = await squarePoint(page, 'e4');
  const box = await page.locator('cg-board').boundingBox();
  await page.mouse.move(offBoard.x, offBoard.y);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width + 10, offBoard.y, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator('cg-board piece:not(.ghost)')).toHaveCount(9);
  await page
    .getByRole('button', { name: 'Posición inicial', exact: true })
    .click();
  await expect(fen).toHaveValue(INITIAL_FEN);
});

test('bloquea posiciones inválidas y conserva todos los datos al cambiar de modo', async ({
  page,
}) => {
  await page.goto('/');
  const analyze = page.getByRole('button', {
    name: 'Analizar posición',
    exact: true,
  });
  const fen = page.getByLabel('FEN de la posición actual');
  await page.getByRole('button', { name: 'Vaciar tablero' }).click();
  await expect(analyze).toBeDisabled();
  await expect(
    page.getByRole('button', { name: 'Análisis', exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText('Falta el rey blanco.', { exact: true }),
  ).toBeVisible();
  await placeByClick(page, 'Rey blancas', 'e1');
  await placeByClick(page, 'Rey negras', 'e8');
  await expect(analyze).toBeEnabled();
  await placeByClick(page, 'Rey blancas', 'a1');
  await expect(
    page.getByText('Hay más de un rey blanco.', { exact: true }),
  ).toBeVisible();
  await expect(analyze).toBeDisabled();
  await page.getByRole('button', { name: 'Deshacer', exact: true }).click();
  await page.getByLabel('Turno', { exact: true }).selectOption('black');
  await page.getByLabel('Medias jugadas', { exact: true }).fill('7');
  await page.getByLabel('Jugada completa', { exact: true }).fill('24');
  await expect(fen).toHaveValue('4k3/8/8/8/8/8/8/4K3 b - - 7 24');
  await analyze.click();
  await expect(
    page.getByRole('heading', { name: 'Análisis de posición' }),
  ).toBeVisible();
  await expect(fen).toHaveValue('4k3/8/8/8/8/8/8/4K3 b - - 7 24');
  await page.getByRole('button', { name: 'Editor', exact: true }).click();
  await expect(page.getByLabel('Turno', { exact: true })).toHaveValue('black');
  await expect(page.getByLabel('Medias jugadas', { exact: true })).toHaveValue(
    '7',
  );
  await expect(page.getByLabel('Jugada completa', { exact: true })).toHaveValue(
    '24',
  );

  await page.getByLabel('Enroque corto de blancas', { exact: true }).check();
  await expect(analyze).toBeDisabled();
  await expect(
    page.getByText(/El derecho de enroque corto de blancas es inconsistente/),
  ).toBeVisible();
  await expect(fen).toHaveValue('4k3/8/8/8/8/8/8/4K3 b K - 7 24');
});

test('conserva enroques y captura al paso al pasar a análisis', async ({
  page,
}) => {
  await page.goto('/');
  const from = await squarePoint(page, 'e2');
  const to = await squarePoint(page, 'e4');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
  const fen = page.getByLabel('FEN de la posición actual');
  await expect
    .poll(async () => (await fen.inputValue()).split(' ')[0])
    .toBe('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR');
  await page.getByLabel('Turno', { exact: true }).selectOption('black');
  await page.getByLabel('Enroque largo de blancas', { exact: true }).uncheck();
  await page
    .getByLabel('Casilla de captura al paso', { exact: true })
    .selectOption('e3');
  await page.getByLabel('Jugada completa', { exact: true }).fill('15');
  const expected =
    'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b Kkq e3 0 15';
  await expect(fen).toHaveValue(expected);
  await page
    .getByRole('button', { name: 'Analizar posición', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Análisis de posición' }),
  ).toBeVisible();
  await expect(fen).toHaveValue(expected);
  await page.getByRole('button', { name: 'Editor', exact: true }).click();
  await expect(
    page.getByLabel('Enroque corto de blancas', { exact: true }),
  ).toBeChecked();
  await expect(
    page.getByLabel('Enroque largo de blancas', { exact: true }),
  ).not.toBeChecked();
  await expect(
    page.getByLabel('Enroque corto de negras', { exact: true }),
  ).toBeChecked();
  await expect(
    page.getByLabel('Enroque largo de negras', { exact: true }),
  ).toBeChecked();
  await expect(
    page.getByLabel('Casilla de captura al paso', { exact: true }),
  ).toHaveValue('e3');
  await expect(fen).toHaveValue(expected);
});

test.describe('edición táctil', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('coloca, reemplaza y borra por toque después de girar el tablero', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Vaciar tablero' }).click();
    await page
      .getByRole('button', { name: 'Girar tablero', exact: true })
      .click();
    await page.getByRole('button', { name: 'Rey blancas', exact: true }).tap();
    const target = await squarePoint(page, 'e1', true);
    await page.touchscreen.tap(target.x, target.y);
    const fen = page.getByLabel('FEN de la posición actual');
    await expect(fen).toHaveValue('8/8/8/8/8/8/8/4K3 w - - 0 1');
    await page.getByRole('button', { name: 'Torre negras', exact: true }).tap();
    const replace = await squarePoint(page, 'e1', true);
    await page.touchscreen.tap(replace.x, replace.y);
    await expect(fen).toHaveValue('8/8/8/8/8/8/8/4r3 w - - 0 1');
    await page
      .getByRole('button', { name: 'Borrar piezas', exact: true })
      .tap();
    const remove = await squarePoint(page, 'e1', true);
    await page.touchscreen.tap(remove.x, remove.y);
    await expect(fen).toHaveValue('8/8/8/8/8/8/8/8 w - - 0 1');
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
});
