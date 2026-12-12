import { expect, test } from '@playwright/test';
import { INITIAL_FEN } from 'chessops/fen';

test('valida texto y archivos FEN sin reemplazar al encontrar una entrada incorrecta', async ({
  page,
}) => {
  await page.goto('/');
  const fen = page.getByLabel('FEN de la posición actual', { exact: true });
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await page
    .getByLabel('Texto FEN, PGN o ASCII', { exact: true })
    .fill('8/8/8/8/8/8/8/8 w - - 0 1');
  await page
    .getByRole('button', { name: 'Validar contenido', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Importar posición', exact: true }),
  ).toBeDisabled();
  await expect(fen).toHaveValue(INITIAL_FEN);
  await page
    .getByLabel('Archivos del dispositivo', { exact: true })
    .setInputFiles('src/tests/fixtures/partial.fen');
  await page
    .getByLabel('Posición o partida detectada', { exact: true })
    .selectOption('1');
  await expect(
    page.getByRole('button', { name: 'Importar posición', exact: true }),
  ).toBeDisabled();
  await page
    .getByLabel('Posición o partida detectada', { exact: true })
    .selectOption('2');
  await expect(
    page.getByRole('button', { name: 'Importar posición', exact: true }),
  ).toBeEnabled();
  await page
    .getByRole('button', { name: 'Importar posición', exact: true })
    .click();
  await expect(fen).toHaveValue('4k3/8/8/8/8/8/8/4K3 b - - 5 20');
  await page.getByRole('button', { name: 'Deshacer', exact: true }).click();
  await expect(fen).toHaveValue(INITIAL_FEN);
});

test('importa PGN múltiple, navega desde SetUp/FEN y selecciona variantes', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await page
    .getByLabel('Archivos del dispositivo', { exact: true })
    .setInputFiles('public/examples/games.pgn');
  await page
    .getByLabel('Posición o partida detectada', { exact: true })
    .selectOption('1');
  await page
    .getByRole('button', { name: 'Importar posición', exact: true })
    .click();
  const fen = page.getByLabel('FEN de la posición actual', { exact: true });
  await expect(fen).toHaveValue('4k3/8/8/8/8/8/8/4K3 b - - 0 23');
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(fen).toHaveValue('8/5k2/8/8/8/8/8/4K3 w - - 1 24');
  await page.getByRole('button', { name: 'Final', exact: true }).click();
  await expect(fen).toHaveValue('8/5k2/8/8/8/8/5K2/8 b - - 2 24');
  await page.getByRole('button', { name: 'Editor', exact: true }).click();
  await page
    .getByRole('button', {
      name: 'Analizar posición de la partida',
      exact: true,
    })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Análisis de posición' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await page
    .getByLabel('Posición o partida detectada', { exact: true })
    .selectOption('0');
  await page
    .getByLabel('Posición de la partida para importar', { exact: true })
    .selectOption({ label: 'Variante · 1. d4' });
  await page
    .getByRole('button', { name: 'Importar posición', exact: true })
    .click();
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await expect(fen).toHaveValue(
    'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq d6 0 2',
  );
  await page.getByRole('button', { name: 'Anterior', exact: true }).click();
  await expect(page.getByLabel('Posición PGN', { exact: true })).toHaveValue(
    '7',
  );
});

test('ASCII solicita los metadatos y no aplica valores inferidos', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await page
    .getByLabel('Archivos del dispositivo', { exact: true })
    .setInputFiles('public/examples/board.txt');
  const apply = page.getByRole('button', {
    name: 'Importar posición',
    exact: true,
  });
  await expect(apply).toBeDisabled();
  await page.getByLabel('Turno ASCII', { exact: true }).selectOption('b');
  await page.getByLabel('Enroques ASCII', { exact: true }).fill('-');
  await page.getByLabel('Captura al paso ASCII', { exact: true }).fill('-');
  await page.getByLabel('Medias jugadas ASCII', { exact: true }).fill('0');
  await expect(apply).toBeDisabled();
  await page.getByLabel('Jugada completa ASCII', { exact: true }).fill('9');
  await apply.click();
  await expect(
    page.getByLabel('FEN de la posición actual', { exact: true }),
  ).toHaveValue(INITIAL_FEN.replace('w KQkq - 0 1', 'b - - 0 9'));
});

test('procesa archivos soltados sin enviar su contenido por la red', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Editor de posición' }),
  ).toBeVisible();
  const requests: { method: string; url: string }[] = [];
  page.on('request', (request) =>
    requests.push({ method: request.method(), url: request.url() }),
  );
  await page.evaluate((fen) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([fen], 'local.txt', { type: 'text/plain' }));
    window.dispatchEvent(
      new DragEvent('drop', {
        dataTransfer: transfer,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, '4k3/8/8/8/8/8/8/4K3 w - - 0 1');
  await expect(
    page.getByRole('dialog', { name: 'Importar posiciones' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Importar posición', exact: true })
    .click();
  await expect(
    page.getByLabel('FEN de la posición actual', { exact: true }),
  ).toHaveValue('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
  expect(requests).toEqual([]);
});

test('el selector de archivos funciona en móvil sin desbordamiento', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await page
    .getByLabel('Archivos del dispositivo', { exact: true })
    .setInputFiles('public/examples/positions.fen');
  await page
    .getByLabel('Posición o partida detectada', { exact: true })
    .selectOption('1');
  expect(
    await page
      .getByRole('dialog', { name: 'Importar posiciones' })
      .evaluate((element) => element.scrollWidth <= element.clientWidth),
  ).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('import-mobile.png'),
    fullPage: true,
  });
  await page
    .getByRole('button', { name: 'Importar posición', exact: true })
    .click();
  await expect(
    page.getByLabel('FEN de la posición actual', { exact: true }),
  ).toHaveValue(
    INITIAL_FEN.replace('8/8/8/8/PPPPPPPP', '8/8/4P3/8/PPPP1PPP').replace(
      'w KQkq - 0 1',
      'b KQkq e3 0 1',
    ),
  );
});
