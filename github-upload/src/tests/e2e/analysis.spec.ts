import { expect, test, type Page } from '@playwright/test';
import { INITIAL_FEN } from 'chessops/fen';

async function openPosition(page: Page, fen: string) {
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await page.getByLabel('Texto FEN, PGN o ASCII', { exact: true }).fill(fen);
  await page
    .getByRole('button', { name: 'Validar contenido', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Importar posición', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Analizar posición', exact: true })
    .click();
}

async function clickSquare(page: Page, key: string, touch = false) {
  const board = page.locator('cg-board');
  await board.scrollIntoViewIfNeeded();
  const box = await board.boundingBox();
  if (!box) throw new Error('No se encuentra el tablero');
  const position = {
    x: ((key.charCodeAt(0) - 97 + 0.5) * box.width) / 8,
    y: ((8 - Number(key[1]) + 0.5) * box.height) / 8,
  };
  if (touch) await board.tap({ position });
  else await board.click({ position });
}

async function move(page: Page, from: string, to: string, touch = false) {
  await clickSquare(page, from, touch);
  await clickSquare(page, to, touch);
}

async function expectPiece(page: Page, selector: string, square: string) {
  const box = await page.locator('cg-board').boundingBox();
  const targetX = box!.x + ((square.charCodeAt(0) - 97 + 0.5) * box!.width) / 8;
  const targetY = box!.y + ((8 - Number(square[1]) + 0.5) * box!.height) / 8;
  await expect
    .poll(async () =>
      page.locator(`cg-board piece.${selector}:not(.ghost)`).evaluateAll(
        (pieces, target) =>
          pieces.some((piece) => {
            const rect = piece.getBoundingClientRect();
            return (
              Math.abs(rect.x + rect.width / 2 - target.x) < 2 &&
              Math.abs(rect.y + rect.height / 2 - target.y) < 2
            );
          }),
        { x: targetX, y: targetY },
      ),
    )
    .toBe(true);
}

test('solo permite jugadas legales, muestra destinos y crea variantes sin borrar la línea', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Análisis', exact: true }).click();
  const fen = page.getByLabel('FEN de la posición actual', { exact: true });
  await clickSquare(page, 'e2');
  await expect(page.locator('cg-board square.move-dest:visible')).toHaveCount(
    2,
  );
  await clickSquare(page, 'e5');
  await expect(fen).toHaveValue(INITIAL_FEN);
  await move(page, 'e2', 'e4');
  await expect(fen).toHaveValue(
    'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
  );
  await move(page, 'd7', 'd5');
  await move(page, 'e4', 'd5');
  await expect(page.locator('cg-board piece:not(.ghost)')).toHaveCount(31);
  await expect(
    page.getByRole('button', { name: '2. exd5', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Inicio', exact: true }).click();
  await expect(fen).toHaveValue(INITIAL_FEN);
  await move(page, 'd2', 'd4');
  await expect(
    page.getByRole('button', { name: '1. e4', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel('Posición del análisis', { exact: true }).locator('option'),
  ).toHaveCount(5);
  await page.getByRole('button', { name: 'Inicio', exact: true }).click();
  await move(page, 'e2', 'e4');
  await expect(
    page.getByLabel('Posición del análisis', { exact: true }),
  ).toHaveValue('1');
  await expect(
    page.getByLabel('Posición del análisis', { exact: true }).locator('option'),
  ).toHaveCount(5);
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(fen).toHaveValue(
    'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2',
  );
});

for (const castle of [
  {
    turn: 'w',
    from: 'e1',
    to: 'g1',
    king: 'g1',
    rook: 'f1',
    color: 'white',
    san: 'O-O',
  },
  {
    turn: 'b',
    from: 'e8',
    to: 'c8',
    king: 'c8',
    rook: 'd8',
    color: 'black',
    san: 'O-O-O',
  },
]) {
  test(`sincroniza rey y torre al enrocar ${castle.turn} ${castle.san}`, async ({
    page,
  }) => {
    await page.goto('/');
    await openPosition(
      page,
      `r3k2r/8/8/8/8/8/8/R3K2R ${castle.turn} KQkq - 0 1`,
    );
    await move(page, castle.from, castle.to);
    await expect(
      page.getByRole('button', {
        name: new RegExp(
          `1\\.${castle.turn === 'b' ? '\\.\\.' : ''} ${castle.san}$`,
        ),
      }),
    ).toBeVisible();
    await expectPiece(page, `${castle.color}.king`, castle.king);
    await expectPiece(page, `${castle.color}.rook`, castle.rook);
  });
}

test('captura al paso y señala el jaque sobre el tablero', async ({ page }) => {
  await page.goto('/');
  await openPosition(page, '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2');
  await move(page, 'e5', 'd6');
  await expect(
    page.getByLabel('FEN de la posición actual', { exact: true }),
  ).toHaveValue('4k3/8/3P4/8/8/8/8/4K3 b - - 0 2');
  await expect(page.locator('cg-board piece.black.pawn')).toHaveCount(0);
  await expectPiece(page, 'white.pawn', 'd6');
  await openPosition(page, 'k3r3/8/8/8/8/8/8/4K3 w - - 0 1');
  await expect(
    page
      .getByRole('region', { name: 'Estado de la posición', exact: true })
      .getByRole('status'),
  ).toHaveText('Jaque.');
  await expect(page.locator('cg-board square.check:visible')).toHaveCount(1);
  await move(page, 'e1', 'd1');
  await expect(page.locator('cg-board square.check:visible')).toHaveCount(0);
});

test('no confirma la coronación hasta elegir y permite cancelarla', async ({
  page,
}) => {
  await page.goto('/');
  const start = '7k/P7/8/8/8/8/8/4K3 w - - 0 1';
  await openPosition(page, start);
  await move(page, 'a7', 'a8');
  await expect(
    page.getByRole('dialog', { name: 'Elige la pieza de coronación' }),
  ).toBeVisible();
  await expect(
    page.getByLabel('FEN de la posición actual', { exact: true }),
  ).toHaveValue(start);
  await page
    .getByRole('button', { name: 'Cancelar coronación', exact: true })
    .click();
  await expectPiece(page, 'white.pawn', 'a7');
  await move(page, 'a7', 'a8');
  await page.getByRole('button', { name: 'Dama', exact: true }).click();
  await expect(
    page.getByLabel('FEN de la posición actual', { exact: true }),
  ).toHaveValue('Q6k/8/8/8/8/8/8/4K3 b - - 0 1');
  await expectPiece(page, 'white.queen', 'a8');
  await expect(
    page.getByRole('button', { name: '1. a8=Q+', exact: true }),
  ).toBeVisible();
});

for (const ending of [
  { fen: '7k/6Q1/6K1/8/8/8/8/8 b - - 0 1', message: /Jaque mate/ },
  { fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', message: /ahogado/ },
  { fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1', message: /material insuficiente/ },
]) {
  test(`detecta terminal: ${ending.fen}`, async ({ page }) => {
    await page.goto('/');
    await openPosition(page, ending.fen);
    await expect(
      page
        .getByRole('region', { name: 'Estado de la posición', exact: true })
        .getByRole('status'),
    ).toContainText(ending.message);
    await clickSquare(page, ending.fen.startsWith('7k') ? 'h8' : 'e1');
    await expect(page.locator('cg-board square.move-dest:visible')).toHaveCount(
      0,
    );
    await expect(
      page.getByLabel('FEN de la posición actual', { exact: true }),
    ).toHaveValue(ending.fen);
  });
}

test('usa las repeticiones del PGN y no las infiere de una FEN aislada', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await page
    .getByLabel('Texto FEN, PGN o ASCII', { exact: true })
    .fill('1.Nf3 Nf6 2.Ng1 Ng8 3.Nf3 Nf6 4.Ng1 Ng8 *');
  await page
    .getByRole('button', { name: 'Validar contenido', exact: true })
    .click();
  await page
    .getByLabel('Posición de la partida para importar', { exact: true })
    .selectOption('8');
  await page
    .getByRole('button', { name: 'Importar posición', exact: true })
    .click();
  await expect(
    page.getByText('Repeticiones observadas en esta rama: 3.', { exact: true }),
  ).toBeVisible();
  const repeated = await page
    .getByLabel('FEN de la posición actual', { exact: true })
    .inputValue();
  await page
    .getByRole('button', { name: 'Reclamar tablas', exact: true })
    .click();
  await expect(
    page
      .getByRole('region', { name: 'Estado de la posición', exact: true })
      .getByRole('status'),
  ).toContainText('triple repetición');
  await openPosition(page, repeated);
  await expect(
    page.getByText('Repeticiones observadas en esta rama: 1.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Reclamar tablas', exact: true }),
  ).toHaveCount(0);
});

test('reclama tablas actuales y con jugada anunciada sin mover las piezas', async ({
  page,
}) => {
  await page.goto('/');
  await openPosition(page, '4k3/8/8/8/8/8/P7/R3K3 w - - 100 51');
  await page
    .getByRole('button', { name: 'Reclamar tablas', exact: true })
    .click();
  await expect(
    page
      .getByRole('region', { name: 'Estado de la posición', exact: true })
      .getByRole('status'),
  ).toContainText('Tablas reclamadas por la regla de 50 jugadas');
  const start = '4k3/8/8/8/8/8/P7/R3K3 w - - 99 51';
  await openPosition(page, start);
  await page
    .getByText('Tablas con una jugada anunciada', { exact: true })
    .click();
  await page
    .getByLabel('Jugada para reclamar', { exact: true })
    .selectOption('e1f1');
  await page
    .getByRole('button', { name: 'Reclamar con esta jugada', exact: true })
    .click();
  await expect(
    page
      .getByRole('region', { name: 'Estado de la posición', exact: true })
      .getByRole('status'),
  ).toContainText('jugada anunciada: Kf1');
  await expect(
    page.getByLabel('FEN de la posición actual', { exact: true }),
  ).toHaveValue(start);
});

test.describe('análisis táctil', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  test('selecciona una subcoronación en móvil', async ({ page }) => {
    await page.goto('/');
    await openPosition(page, '7k/P7/8/8/8/8/8/4K3 w - - 0 1');
    await move(page, 'a7', 'a8', true);
    await page.getByRole('button', { name: 'Caballo', exact: true }).tap();
    await expect(
      page
        .getByRole('region', { name: 'Estado de la posición', exact: true })
        .getByRole('status'),
    ).toContainText('material insuficiente');
    await expectPiece(page, 'white.knight', 'a8');
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
});
