import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { INITIAL_FEN } from 'chessops/fen';
import {
  parseBackup,
  SESSION_KEY,
  LIBRARY_KEY,
} from '../../features/library/model';

test('biblioteca completa, exportaciones reales, copia validada, evaluación y URL compartida', async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await page
    .getByLabel('Texto FEN, PGN o ASCII', { exact: true })
    .fill('[Event "Prueba local"]\n[White "Dave"]\n\n1. e4 e5 2. Nf3 Nc6 *');
  await page
    .getByRole('button', { name: 'Validar contenido', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Importar posición', exact: true })
    .click();
  await page.getByLabel('Posición PGN', { exact: true }).selectOption('2');
  await page
    .getByLabel('Límite del motor', { exact: true })
    .selectOption('depth');
  await page.getByLabel('Profundidad objetivo', { exact: true }).fill('6');
  await page
    .getByRole('button', { name: 'Iniciar análisis del motor', exact: true })
    .click();
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor preparado',
    { timeout: 90_000 },
  );
  await expect(page.locator('.engine-best')).toBeVisible();
  await page
    .getByRole('button', { name: 'Detener motor', exact: true })
    .click();
  const fen = await page
    .getByLabel('FEN de la posición actual', { exact: true })
    .inputValue();
  await page.getByRole('button', { name: 'Biblioteca', exact: true }).click();
  const library = page.getByRole('dialog', { name: 'Biblioteca local' });
  await page
    .getByLabel('Nombre de la posición', { exact: true })
    .fill('Apertura española');
  await page
    .getByLabel('Notas de la posición', { exact: true })
    .fill('Preparar Nf3. <script>sin ejecutar</script>');
  await page
    .getByRole('button', { name: 'Guardar nueva posición', exact: true })
    .click();
  await expect(library.getByRole('status')).toContainText('guardada');
  await page
    .getByRole('button', { name: 'Apertura española', exact: true })
    .click();
  await expect(
    page.getByRole('region', { name: 'Detalle de posición guardada' }),
  ).toContainText('versión 19.0.2');
  const dump = await Promise.all([
    page.waitForEvent('download'),
    page
      .getByRole('button', { name: 'Exportar biblioteca JSON', exact: true })
      .click(),
  ]);
  const raw = await readFile((await dump[0].path())!, 'utf8');
  const entries = parseBackup(raw);
  expect(entries).toHaveLength(1);
  expect(entries[0].history.nodes).toHaveLength(5);
  expect(entries[0].history.cursor).toBe(2);
  expect(entries[0].evaluation?.depth).toBeGreaterThanOrEqual(1);
  for (const [label, contains] of [
    ['Exportar FEN', fen],
    ['Exportar PGN', '[Event "Prueba local"]'],
  ] as const) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: label, exact: true }).click(),
    ]);
    expect(await readFile((await download.path())!, 'utf8')).toContain(
      contains,
    );
  }
  await page
    .getByRole('button', { name: 'Compartir posición', exact: true })
    .click();
  const url = await page
    .getByLabel('URL para compartir', { exact: true })
    .inputValue();
  expect(new URL(url).hash).toContain('fen=');
  const shared = await context.newPage();
  await shared.goto(url);
  await expect(
    shared.getByLabel('FEN de la posición actual', { exact: true }),
  ).toHaveValue(fen);
  await expect(
    shared
      .getByLabel('Posición del análisis', { exact: true })
      .locator('option'),
  ).toHaveCount(1);
  await shared.close();
  await page
    .getByLabel('Renombrar posición', { exact: true })
    .fill('Repertorio principal');
  await page
    .getByLabel('Notas guardadas', { exact: true })
    .fill('Notas nuevas');
  await page
    .getByRole('button', { name: 'Guardar nombre y notas', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Duplicar posición', exact: true })
    .click();
  await page.getByLabel('Buscar por nombre', { exact: true }).fill('(copia)');
  await expect(page.locator('.library-list li')).toHaveCount(1);
  await page.getByLabel('Buscar por nombre', { exact: true }).fill('');
  await page
    .getByLabel('Ordenar por fecha', { exact: true })
    .selectOption('created-asc');
  await expect(page.locator('.library-list li').first()).toContainText(
    'Repertorio principal',
  );
  await page
    .getByRole('button', { name: 'Repertorio principal (copia)', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Eliminar posición', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Confirmar eliminación', exact: true })
    .click();
  await expect(page.locator('.library-list li')).toHaveCount(1);
  const before = await page.evaluate(
    (key) => localStorage.getItem(key),
    LIBRARY_KEY,
  );
  await page.getByLabel('Importar copia JSON', { exact: true }).setInputFiles({
    name: 'partial.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        positions: [entries[0], { ...entries[0], id: 'broken', fen: 'bad' }],
      }),
    ),
  });
  await expect(library.getByRole('alert')).toBeVisible();
  expect(
    await page.evaluate((key) => localStorage.getItem(key), LIBRARY_KEY),
  ).toBe(before);
  await page.getByLabel('Importar copia JSON', { exact: true }).setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(raw),
  });
  await expect(page.locator('.library-list li')).toHaveCount(2);
  await page
    .getByRole('button', { name: 'Repertorio principal', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Recuperar posición', exact: true })
    .click();
  await expect(
    page.getByLabel('FEN de la posición actual', { exact: true }),
  ).toHaveValue(fen);
  await expect(page.getByLabel('Posición PGN', { exact: true })).toHaveValue(
    '2',
  );
  await expect(page.getByLabel('Estado del motor')).toHaveText(
    'Motor sin cargar',
  );
  await page
    .getByRole('button', { name: 'Girar tablero', exact: true })
    .click();
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) || 'null')?.orientation,
        SESSION_KEY,
      ),
    )
    .toBe('black');
  await page.reload();
  await expect(
    page.getByLabel('FEN de la posición actual', { exact: true }),
  ).toHaveValue(fen);
  await expect(page.getByLabel('Posición PGN', { exact: true })).toHaveValue(
    '2',
  );
  await expect(
    page.getByRole('group', {
      name: 'Tablero de análisis. Negras abajo.',
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Biblioteca', exact: true }).click();
  await expect(
    page.getByLabel('Nombre de la posición', { exact: true }),
  ).toHaveValue('Repertorio principal');
  await expect(
    page.getByLabel('Notas de la posición', { exact: true }),
  ).toHaveValue('Notas nuevas');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page.screenshot({
    path: 'test-results/library-mobile.png',
    fullPage: true,
  });
});

test('errores de cuota, datos corruptos y recuperación de borrador sin perder copia original', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Vaciar tablero', exact: true })
    .click();
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(localStorage.getItem(key) || 'null')?.editor.boardFen,
        SESSION_KEY,
      ),
    )
    .toBe('8/8/8/8/8/8/8/8');
  await page.reload();
  await expect(page.locator('cg-board piece')).toHaveCount(0);
  await page.evaluate(
    (key) => localStorage.setItem(key, 'broken session'),
    SESSION_KEY,
  );
  await page.reload();
  await expect(page.getByLabel('Estado del almacenamiento')).toContainText(
    'No se pudo recuperar',
  );
  await page.evaluate(
    () => new Promise<void>((resolve) => setTimeout(resolve, 850)),
  );
  expect(
    await page.evaluate((key) => localStorage.getItem(key), SESSION_KEY),
  ).toBe('broken session');
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('quota', 'QuotaExceededError');
    };
  });
  await page.getByRole('button', { name: 'Biblioteca', exact: true }).click();
  await page
    .getByLabel('Nombre de la posición', { exact: true })
    .fill('Prueba cuota');
  await page
    .getByRole('button', { name: 'Guardar nueva posición', exact: true })
    .click();
  await expect(
    page.getByRole('dialog', { name: 'Biblioteca local' }).getByRole('alert'),
  ).toContainText('Almacenamiento lleno');
  expect(
    await page.evaluate((key) => localStorage.getItem(key), LIBRARY_KEY),
  ).toBeNull();
  await page
    .getByRole('button', { name: 'Cerrar biblioteca', exact: true })
    .click();
  // Shared malformed FEN is rejected; defaults remain legal.
  await page.goto('/#fen=invalid');
  await expect(page.getByLabel('Estado del almacenamiento')).toContainText(
    'Enlace inválido',
  );
  await expect(
    page.getByLabel('FEN de la posición actual', { exact: true }),
  ).toHaveValue(INITIAL_FEN);
});

test('restaura una copia válida aunque los datos locales originales estén corruptos', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(
    (key) => localStorage.setItem(key, '{datos dañados'),
    LIBRARY_KEY,
  );
  await page.getByRole('button', { name: 'Biblioteca', exact: true }).click();
  const library = page.getByRole('dialog', { name: 'Biblioteca local' });
  await expect(library.getByRole('alert')).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page
      .getByRole('button', {
        name: 'Exportar datos originales JSON',
        exact: true,
      })
      .click(),
  ]);
  expect(await readFile((await download.path())!, 'utf8')).toBe(
    '{datos dañados',
  );
  const stamp = '2026-12-12T12:00:00Z';
  const backup = {
    version: 1,
    positions: [
      {
        id: 'restored',
        name: 'Restaurada',
        fen: INITIAL_FEN,
        pgn: null,
        history: {
          rootFen: INITIAL_FEN,
          cursor: 0,
          title: 'Restaurada',
          origin: 'position',
          nodes: [{ parent: null }],
        },
        createdAt: stamp,
        modifiedAt: stamp,
        notes: 'Copia segura',
        evaluation: null,
      },
    ],
  };
  await page
    .getByLabel('Reemplazar biblioteca al importar', { exact: true })
    .check();
  await page.getByLabel('Importar copia JSON', { exact: true }).setInputFiles({
    name: 'restore.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(
    page.getByRole('button', { name: 'Restaurada', exact: true }),
  ).toBeVisible();
  expect(
    parseBackup(
      (await page.evaluate((key) => localStorage.getItem(key), LIBRARY_KEY))!,
    ),
  ).toHaveLength(1);
});

test('guardar sesión expresamente recupera una sesión corrupta', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(
    (key) => localStorage.setItem(key, 'corrupt'),
    SESSION_KEY,
  );
  await page.reload();
  await expect(page.getByLabel('Estado del almacenamiento')).toContainText(
    'No se pudo recuperar',
  );
  await page.getByRole('button', { name: 'Biblioteca', exact: true }).click();
  await page
    .getByRole('button', { name: 'Guardar sesión actual', exact: true })
    .click();
  await expect(page.getByLabel('Estado del almacenamiento')).toHaveCount(0);
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).version,
      SESSION_KEY,
    ),
  ).toBe(1);
});
