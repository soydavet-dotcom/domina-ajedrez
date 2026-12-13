import { expect, test } from '@playwright/test';
import { Chess } from 'chessops/chess';
import { parseFen } from 'chessops/fen';
import { parseSan } from 'chessops/san';
import { makeFen } from 'chessops/fen';

test('panel real progresivo, MultiPV, flecha, exploración y barra adaptable', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Analizar posición', exact: true })
    .click();
  await expect(
    page.getByLabel('Líneas del motor').locator('option'),
  ).toHaveText(['1', '2', '3', '5']);
  await page.getByLabel('Líneas del motor').selectOption('5');
  await page
    .getByLabel('Límite del motor', { exact: true })
    .selectOption('infinite');
  await page
    .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
    .click();
  await expect(page.locator('.engine-line')).toHaveCount(5, {
    timeout: 90_000,
  });
  await expect(page.getByLabel('Estado del motor')).toHaveText('Analizando');
  await expect(page.locator('.engine-best')).toContainText('Mejor jugada:');
  await expect(page.locator('svg.cg-shapes line')).toHaveCount(1);
  const nodes = page
    .getByLabel('Estadísticas del motor')
    .locator('div')
    .filter({ has: page.locator('dt', { hasText: /^Nodos$/ }) })
    .locator('dd');
  const before = await nodes.innerText();
  await expect(nodes).not.toHaveText(before);
  await page
    .getByRole('button', { name: 'Detener motor', exact: true })
    .click();
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor preparado',
  );
  await expect(page.getByLabel('Estadísticas del motor')).toContainText(
    'Selectiva',
  );
  await page.screenshot({
    path: 'test-results/analysis-panel-desktop.png',
    fullPage: true,
  });
  const firstLine = page.locator('.engine-line').first();
  const moves = await firstLine.locator('.pv-moves button').allTextContents();
  expect(moves.length).toBeGreaterThanOrEqual(2);
  const fen = page.getByLabel('FEN de la posición actual', { exact: true });
  const rootFen = await fen.inputValue();
  const chess = Chess.fromSetup(parseFen(rootFen).unwrap()).unwrap();
  for (const label of moves.slice(0, 2)) {
    const move = parseSan(chess, label.replace(/^\d+\.{1,3}\s*/, ''));
    expect(move).toBeDefined();
    chess.play(move!);
  }
  await firstLine.locator('.pv-moves button').nth(1).click();
  expect((await fen.inputValue()).split(' ').slice(0, 2)).toEqual(
    makeFen(chess.toSetup()).split(' ').slice(0, 2),
  );
  await expect(page.locator('.engine-line')).toHaveCount(0);
  await expect(page.locator('svg.cg-shapes line')).toHaveCount(0);
  await expect(page.locator('.evaluation-bar')).toHaveAttribute(
    'aria-label',
    /Sin evaluación/,
  );
  await page.getByRole('button', { name: 'Inicio', exact: true }).click();
  await expect(fen).toHaveValue(rootFen);
  await page.getByLabel('Líneas del motor').selectOption('1');
  await page
    .getByLabel('Límite del motor', { exact: true })
    .selectOption('depth');
  await page.getByLabel('Profundidad objetivo', { exact: true }).fill('7');
  await page
    .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
    .click();
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor preparado',
    { timeout: 30_000 },
  );
  await expect(page.locator('.engine-line')).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page
    .getByRole('button', { name: 'Girar tablero', exact: true })
    .click();
  await expect(page.locator('.evaluation-bar')).toHaveClass(/black/);
  await page.screenshot({
    path: 'test-results/analysis-panel-mobile.png',
    fullPage: true,
  });
  await page
    .getByRole('button', { name: 'Liberar motor', exact: true })
    .click();
});

for (const [fen, result] of [
  ['7k/6Q1/5K2/8/8/8/8/8 b - - 0 1', 'Jaque mate'],
  ['7k/5K2/6Q1/8/8/8/8/8 b - - 0 1', 'Tablas por ahogado'],
])
  test(`terminal: ${result}`, async ({ page }) => {
    await page.goto('/');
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
    await expect(page.locator('.engine-state')).toContainText(result);
    await expect(
      page.getByRole('button', {
        name: 'Iniciar análisis del motor',
        exact: true,
      }),
    ).toBeDisabled();
    await expect(page.locator('.engine-best')).toHaveCount(0);
    await expect(page.locator('.evaluation-bar')).toHaveAttribute(
      'aria-label',
      new RegExp(result),
    );
  });
