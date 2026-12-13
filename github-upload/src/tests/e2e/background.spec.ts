import { expect, test } from '@playwright/test';
test('segundo plano pausa, libera tras 60 s y reanuda Full sin bajar fuerza', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Analizar posición', exact: true })
    .click();
  await page.getByLabel('Perfil de análisis').selectOption('maximum');
  await page
    .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
    .click();
  const play = page.getByRole('button', {
    name: 'Jugar mejor movimiento',
    exact: true,
  });
  await expect(play).toBeEnabled({ timeout: 90000 });
  await page.clock.install();
  // Policy test: simulated visibility event and virtual idle time, not a physical background tab/device.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(
    page.getByText(
      'Análisis pausado en segundo plano; se reanudará al volver.',
      { exact: true },
    ),
  ).toBeVisible();
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor preparado',
  );
  await page.clock.fastForward(60100);
  await page.clock.runFor(250);
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor sin cargar',
  );
  await expect.poll(() => page.workers().length).toBe(0);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => false,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.resume();
  await expect(play).toBeEnabled({ timeout: 90000 });
  await expect(
    page.getByRole('heading', { name: 'Stockfish 19 Full NNUE · multihilo' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Liberar motor', exact: true })
    .click();
});
