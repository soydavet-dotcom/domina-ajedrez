import { expect, test, type Page } from '@playwright/test';
import { INITIAL_FEN } from 'chessops/fen';
async function importFen(page: Page, fen: string) {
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
async function start(page: Page) {
  await page
    .getByLabel('Límite del motor', { exact: true })
    .selectOption('depth');
  await page.getByLabel('Profundidad objetivo', { exact: true }).fill('8');
  await page
    .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Jugar mejor movimiento', exact: true }),
  ).toBeEnabled({ timeout: 90000 });
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor preparado',
    { timeout: 30000 },
  );
}
test('regresión: signos visibles en evaluación y barra con negras/blancas al turno', async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.goto('/');
  for (const [fen, expected] of [
    ['4k3/7p/8/8/8/8/P7/3QK3 b - - 0 1', /^(?:[\u2264\u2265]\s*)?(?:\+|M\+)/],
    ['3qk3/7p/8/8/8/8/P7/4K3 w - - 0 1', /^(?:[\u2264\u2265]\s*)?(?:-|M-)/],
  ] as const) {
    await importFen(page, fen);
    await start(page);
    const value = page
      .getByLabel('Estadísticas del motor')
      .locator('div')
      .filter({ has: page.locator('dt', { hasText: /^Evaluación$/ }) })
      .locator('dd');
    await expect(value).toHaveText(expected);
    const text = await value.innerText();
    await expect(page.locator('.evaluation-bar')).toHaveAttribute(
      'aria-label',
      `Evaluación desde blancas: ${text}`,
    );
    await page
      .getByRole('button', { name: 'Detener motor', exact: true })
      .click();
  }
  await page
    .getByRole('button', { name: 'Liberar motor', exact: true })
    .click();
});
test('regresión: una FEN igual con raíz nueva nunca recupera la recomendación antigua', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Analizar posición', exact: true })
    .click();
  await start(page);
  const session = await page
    .locator('.engine-state')
    .getAttribute('data-result-session-id');
  expect(session).toBeTruthy();
  await page
    .getByRole('button', { name: 'Detener motor', exact: true })
    .click();
  await importFen(page, INITIAL_FEN);
  const panel = page.locator('.engine-state');
  expect(await panel.getAttribute('data-session-id')).not.toBe(session);
  await expect(panel).toHaveAttribute('data-result-session-id', '');
  await expect(
    page.getByRole('button', { name: 'Jugar mejor movimiento', exact: true }),
  ).toBeDisabled();
  await expect(page.locator('.engine-best')).toHaveCount(0);
  await expect(page.locator('svg.cg-shapes line')).toHaveCount(0);
  await expect(page.locator('.evaluation-bar')).toHaveAttribute(
    'aria-label',
    'Evaluación desde blancas: Sin evaluación',
  );
  await expect(
    page.getByLabel('FEN de la posición actual', { exact: true }),
  ).toHaveValue(INITIAL_FEN);
  await page
    .getByRole('button', { name: 'Liberar motor', exact: true })
    .click();
});
