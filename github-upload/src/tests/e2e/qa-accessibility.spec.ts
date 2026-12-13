import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
for (const [name, width, height] of [
  ['desktop', 1440, 1000],
  ['tablet', 820, 1180],
  ['mobile', 390, 844],
] as const)
  test(`QA accesibilidad, teclado y consola: ${name}`, async ({
    page,
  }, info) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto('/');
    const scan = async (label: string) => {
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      await info.attach(`axe-${label}`, {
        body: JSON.stringify(
          { violations: result.violations, incomplete: result.incomplete },
          null,
          2,
        ),
        contentType: 'application/json',
      });
      expect(
        result.violations,
        JSON.stringify(
          result.violations.map((v) => ({
            id: v.id,
            targets: v.nodes.map((n) => n.target),
          })),
        ),
      ).toEqual([]);
    };
    await scan('editor');
    await page.getByRole('button', { name: 'Biblioteca', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('dialog', { name: 'Biblioteca local' }),
    ).toBeVisible();
    await scan('library');
    await page.keyboard.press('Escape');
    await expect(
      page.getByRole('dialog', { name: 'Biblioteca local' }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Biblioteca', exact: true }),
    ).toBeFocused();
    await page.getByRole('button', { name: 'Importar', exact: true }).focus();
    await page.keyboard.press('Enter');
    await scan('import');
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
    await page
      .getByRole('button', { name: 'Analizar posición', exact: true })
      .click();
    await scan('analysis');
    await page
      .getByLabel('Límite del motor', { exact: true })
      .selectOption('depth');
    await page.getByLabel('Profundidad objetivo', { exact: true }).fill('6');
    await page
      .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
      .click();
    await expect(page.getByLabel('Estado del motor')).toHaveText(
      'Motor preparado',
      { timeout: 60000 },
    );
    await scan('engine-results');
    await page
      .getByRole('button', { name: 'Liberar motor', exact: true })
      .click();
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    expect(errors).toEqual([]);
    await page.screenshot({
      path: `test-results/qa-${name}.png`,
      fullPage: true,
    });
  });

test('tablero operable por teclado con las reglas reales y edición reversible', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Analizar posición', exact: true })
    .click();
  const board = page.getByRole('group', {
    name: 'Tablero de análisis. Blancas abajo.',
    exact: true,
  });
  await board.focus();
  await page.keyboard.press('Home');
  for (let n = 0; n < 4; n++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(
    page.getByLabel('FEN de la posición actual', { exact: true }),
  ).toHaveValue('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1');
  await page.getByRole('button', { name: 'Editor', exact: true }).click();
  await page.getByRole('button', { name: 'Dama blancas', exact: true }).click();
  const edit = page.getByRole('group', {
    name: 'Tablero de edición. Blancas abajo.',
    exact: true,
  });
  await edit.focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  const fen = page.getByLabel('FEN de la posición actual', { exact: true });
  const painted = await fen.inputValue();
  expect(painted).toContain('/QNBQKBNR ');
  await page.keyboard.press('Delete');
  await expect(fen).not.toHaveValue(painted);
  await page.getByRole('button', { name: 'Deshacer', exact: true }).click();
  await expect(fen).toHaveValue(painted);
});
