import { expect, test } from '@playwright/test';

test('carga la base y habilita aislamiento de origen', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'DÓMINA | AJEDREZ' }),
  ).toBeVisible();
  expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true);
  const manifest = await (
    await page.request.get('/engine-manifest.json')
  ).json();
  const response = await page.request.head(
    `/engine/${manifest.directory}/stockfish-19.wasm`,
  );
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('application/wasm');
});
