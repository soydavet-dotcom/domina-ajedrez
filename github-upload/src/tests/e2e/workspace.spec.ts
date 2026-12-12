import { expect, test } from '@playwright/test';

for (const viewport of [
  { name: 'escritorio', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'movil', width: 390, height: 844 },
  { name: 'movil-estrecho', width: 320, height: 740 },
]) {
  test(`estructura visual en ${viewport.name}`, async ({ page }, testInfo) => {
    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height,
    });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await page.getByRole('button', { name: 'Análisis', exact: true }).click();
    const board = page.locator('cg-board');
    await expect(board).toHaveCount(1);
    await expect(board.locator('piece:not(.ghost)')).toHaveCount(32);
    await expect(page.locator('coords.files coord')).toHaveCount(8);
    await expect(page.locator('coords.ranks coord')).toHaveCount(8);
    await expect(board).toHaveCSS('background-image', /url\(/);
    await expect(board.locator('piece.white.king')).toHaveCSS(
      'background-image',
      /url\(/,
    );

    const assetsLoaded = await board.evaluate(async (element) => {
      const urls = new Set<string>();
      for (const node of [element, ...element.querySelectorAll('piece')]) {
        const image = getComputedStyle(node).backgroundImage;
        const url = image.match(/^url\(["']?(.*?)["']?\)$/)?.[1];
        if (url) urls.add(url);
      }
      return Promise.all(
        [...urls].map(async (url) => {
          const image = new Image();
          image.src = url;
          try {
            await image.decode();
            return true;
          } catch {
            return false;
          }
        }),
      ).then((results) => results.length >= 13 && results.every(Boolean));
    });
    expect(assetsLoaded).toBe(true);
    const bounds = await board.boundingBox();
    const panel = await page.locator('.analysis-panel').boundingBox();
    expect(bounds).not.toBeNull();
    expect(panel).not.toBeNull();
    expect(Math.abs(bounds!.width - bounds!.height)).toBeLessThan(2);
    expect(bounds!.width).toBeGreaterThan(
      viewport.width <= 960 ? viewport.width - 50 : 300,
    );
    if (viewport.width <= 960) {
      expect(panel!.y).toBeGreaterThanOrEqual(bounds!.y + bounds!.height);
    } else {
      expect(panel!.x).toBeGreaterThanOrEqual(bounds!.x + bounds!.width);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);

    await page.getByRole('button', { name: 'Girar tablero' }).click();
    await expect(
      page.getByRole('group', { name: /Tablero de análisis.*Negras abajo/ }),
    ).toBeVisible();
    await expect(page.locator('.board-host')).toHaveClass(/orientation-black/);
    await page
      .getByRole('button', { name: 'Coordenadas', exact: true })
      .click();
    await expect(page.locator('coords')).toHaveCount(0);
    await page
      .getByRole('button', { name: 'Coordenadas', exact: true })
      .click();
    await page.getByRole('button', { name: 'Girar tablero' }).click();
    await page.getByRole('button', { name: 'Editor', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Editor de posición' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Análisis', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Análisis de posición' }),
    ).toBeVisible();
    expect(errors).toEqual([]);

    const screenshot = testInfo.outputPath(`${viewport.name}.png`);
    await page.screenshot({ path: screenshot, fullPage: true });
    await testInfo.attach(viewport.name, {
      path: screenshot,
      contentType: 'image/png',
    });
  });
}
