import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INITIAL_FEN } from 'chessops/fen';
import { completeAscii, EMPTY_METADATA } from '../features/import-export/ascii';
import {
  importContent,
  importFiles,
  MAX_IMPORT_BYTES,
} from '../features/import-export/importContent';
import { readFen } from '../features/import-export/fen';
import {
  createEditorHistory,
  editorReducer,
} from '../features/editor/editorReducer';

const fixture = (path: string) =>
  readFileSync(new URL(path, import.meta.url), 'utf8');
const example = (name: string) => fixture(`../../public/examples/${name}`);

describe('detección e importación FEN', () => {
  it('lee FEN pegada con BOM y saltos Windows', () => {
    const report = importContent(`\uFEFF${INITIAL_FEN}\r\n`);
    expect(report.entries[0].format).toBe('FEN');
    expect(report.entries[0].nodes[0].fen).toBe(INITIAL_FEN);
    expect(report.entries[0].errors).toEqual([]);
  });
  it('lee el archivo de ejemplo con múltiples posiciones', () => {
    const report = importContent(example('positions.fen'));
    expect(report.entries).toHaveLength(2);
    expect(report.entries.every((entry) => entry.errors.length === 0)).toBe(
      true,
    );
    expect(report.entries[1].nodes[0].fen).toContain('b KQkq e3 0 1');
  });
  it('conserva entradas válidas y señala líneas parcialmente incorrectas', () => {
    const report = importContent(fixture('./fixtures/partial.fen'));
    expect(report.entries).toHaveLength(3);
    expect(report.entries[0].errors).toEqual([]);
    expect(report.entries[1].errors[0]).toContain('Falta el rey');
    expect(report.entries[2].errors).toEqual([]);
  });
  it.each([
    '4k3/8/8/8/8/8/8/4K3',
    '4k3/8/8/8/8/8/8/4K3 w - - 0 0',
    '4k3/8/8/8/8/8/8/4K3 w K - 0 1',
    '4k3/8/8/8/8/8/8/4K3 w - e3 0 1',
    '4k3/8/8/8/8/8/8/4K3 w - - 0 1 EXTRA',
    '4k3/8/8/8/8/8/8/3PK3 w - - 0 1',
    '4k3/8/8/8/8/8/8/4K4 w - - 0 1',
  ])('rechaza FEN incompleta o inconsistente: %s', (fen) => {
    expect(() => readFen(fen)).toThrow();
  });
  it('el reducer no reemplaza una posición con datos inválidos', () => {
    const history = createEditorHistory();
    expect(
      editorReducer(history, {
        type: 'load',
        position: { ...history.present, boardFen: '8/8/8/8/8/8/8/8' },
      }),
    ).toBe(history);
    const changed = editorReducer(history, {
      type: 'load',
      position: readFen('4k3/8/8/8/8/8/8/4K3 b - - 7 24'),
    });
    expect(editorReducer(changed, { type: 'undo' }).present).toEqual(
      history.present,
    );
  });
});

describe('PGN reconstruido con Chessops', () => {
  it('rechaza números de jugada incompatibles con el inicio y variantes vacías', () => {
    for (const text of ['99. e4 e5 *', '1... e4 *', '1. e4 () e5 *']) {
      expect(importContent(text).entries[0].errors.length).toBeGreaterThan(0);
    }
  });
  it('reconstruye varias partidas, variantes y un inicio con SetUp/FEN y turno negro', () => {
    const report = importContent(example('games.pgn'));
    expect(report.errors).toEqual([]);
    expect(report.entries).toHaveLength(2);
    expect(report.entries.map((entry) => entry.errors)).toEqual([[], []]);
    const first = report.entries[0];
    expect(first.nodes).toHaveLength(9);
    expect(first.nodes.find((node) => node.label === '1. d4')?.variation).toBe(
      1,
    );
    expect(first.nodes.find((node) => node.label === '1. d4')?.parent).toBe(0);
    expect(first.nodes.find((node) => node.label === '3... a6')).toBeDefined();
    const second = report.entries[1];
    expect(second.nodes[0].fen).toBe('4k3/8/8/8/8/8/8/4K3 b - - 0 23');
    expect(second.nodes[1].label).toBe('23... Kf7');
    expect(second.nodes[2].fen).toBe('8/5k2/8/8/8/8/5K2/8 b - - 2 24');
  });
  it('no descarta tokens desconocidos ni importa prefijos de partidas ilegales', () => {
    const report = importContent(fixture('./fixtures/partial.pgn'));
    expect(report.entries).toHaveLength(3);
    expect(report.entries[0].errors).toEqual([]);
    expect(report.entries[1].errors.join(' ')).toContain('Jugada ilegal');
    expect(report.entries[2].errors.join(' ')).toContain('BASURA');
  });
  it('valida también las jugadas de variantes secundarias', () => {
    const report = importContent('1. e4 (1. e5) e5 *');
    expect(report.entries[0].errors.join(' ')).toContain('variante');
  });
  it.each([
    '1. e4 (1. d4 *',
    '1. e4 {comentario sin cerrar',
    '[SetUp "1"]\n1. e4 *',
    '[SetUp "0"]\n[FEN "4k3/8/8/8/8/8/8/4K3 w - - 0 1"]\n*',
    '[SetUp "1"]\n[FEN "8/8/8/8/8/8/8/8 w - - 0 1"]\n*',
    '[Variant "Atomic"]\n1. e4 *',
    '[Result "1-0"]\n1. e4 0-1',
    '[Event "Una"]\n[Event "Otra"]\n1. e4 *',
  ])('rechaza estructura o metadatos PGN incorrectos: %s', (text) => {
    const report = importContent(text);
    expect(
      report.errors.length +
        report.entries.reduce((total, entry) => total + entry.errors.length, 0),
    ).toBeGreaterThan(0);
  });
  it('acepta comentarios, NAG, enroque y promoción legales', () => {
    expect(
      importContent('1.e4 {nota} e5 2.Nf3 $1 Nc6 3.Bc4 Nf6 4.O-O *').entries[0]
        .errors,
    ).toEqual([]);
    const promotion =
      '[SetUp "1"]\n[FEN "7k/P7/8/8/8/8/8/4K3 w - - 0 1"]\n1. a8=Q+ *';
    expect(importContent(promotion).entries[0].nodes[1].fen).toContain('Q6k/');
  });
  it('admite PGN sin etiquetas y separa partidas por resultado', () => {
    const report = importContent('1. e4 e5 *\n1. d4 d5 1/2-1/2');
    expect(report.entries).toHaveLength(2);
    expect(report.entries.every((entry) => entry.errors.length === 0)).toBe(
      true,
    );
  });
  it('señala la falta de resultado y de SetUp sin inventarlos', () => {
    expect(importContent('1. e4 e5').entries[0].warnings[0]).toContain(
      'resultado',
    );
    const report = importContent(
      '[FEN "4k3/8/8/8/8/8/8/4K3 w - - 0 1"]\n1. Kf2 *',
    );
    expect(report.entries[0].warnings[0]).toContain('SetUp');
  });
});

describe('ASCII', () => {
  it('no infiere los metadatos faltantes', () => {
    const entry = importContent(example('board.txt')).entries[0];
    expect(entry.format).toBe('ASCII');
    expect(completeAscii(entry, EMPTY_METADATA).errors[0]).toContain(
      'Completa',
    );
    expect(
      completeAscii(entry, {
        turn: 'w',
        castling: 'KQkq',
        ep: '-',
        halfmoves: '0',
        fullmoves: '1',
      }).nodes[0].fen,
    ).toBe(INITIAL_FEN);
  });
  it('admite espacios y metadatos presentes', () => {
    const entry = importContent(example('board-with-metadata.txt')).entries[0];
    const completed = completeAscii(entry, {
      ...EMPTY_METADATA,
      ...entry.ascii!.metadata,
    });
    expect(completed.errors).toEqual([]);
    expect(completed.nodes[0].fen).toBe(INITIAL_FEN);
  });
  it('rechaza filas incompletas, símbolos inválidos y metadatos duplicados', () => {
    for (const invalid of [
      example('board.txt').trim().split('\n').slice(0, 7).join('\n'),
      example('board.txt').replace('pppppppp', 'pppXpppp'),
      `${example('board.txt')}\nturn: w\nturn: b`,
    ]) {
      const entry = importContent(invalid).entries[0];
      expect(entry.errors.length).toBeGreaterThan(0);
    }
  });
});

describe('archivos locales y límites', () => {
  it('valida archivos de ejemplo y rechaza archivos con contenido inválido', async () => {
    const valid = await importFiles([
      new File([example('position.txt')], 'position.txt'),
      new File([example('game.txt')], 'game.txt'),
    ]);
    expect(valid.entries.map((entry) => entry.errors)).toEqual([[], []]);
    const invalid = await importFiles([
      new File([fixture('./fixtures/invalid.fen')], 'invalid.fen'),
      new File([fixture('./fixtures/invalid.pgn')], 'invalid.pgn'),
      new File([fixture('./fixtures/invalid-ascii.txt')], 'invalid-ascii.txt'),
    ]);
    expect(invalid.entries).toHaveLength(3);
    expect(invalid.entries.every((entry) => entry.errors.length > 0)).toBe(
      true,
    );
  });
  it('lee .fen, .pgn y .txt por contenido, sin depender de la extensión para detectar formato', async () => {
    const report = await importFiles([
      new File([INITIAL_FEN], 'one.fen'),
      new File(['1. e4 e5 *'], 'game.pgn'),
      new File([INITIAL_FEN], 'position.txt'),
      new File(['1. d4 d5 *'], 'actually-pgn.fen'),
    ]);
    expect(report.errors).toEqual([]);
    expect(report.entries.map((entry) => entry.format)).toEqual([
      'FEN',
      'PGN',
      'FEN',
      'PGN',
    ]);
  });
  it('retiene los archivos válidos y comunica los ilegibles', async () => {
    const report = await importFiles([
      new File([INITIAL_FEN], 'good.fen'),
      new File([INITIAL_FEN], 'bad.exe'),
      new File([new Uint8Array([0xff, 0xfe, 0xff])], 'bad.txt'),
    ]);
    expect(report.entries).toHaveLength(1);
    expect(report.errors).toHaveLength(2);
  });
  it('rechaza vacío, formato desconocido y archivos excesivos', async () => {
    expect(importContent('').errors.length).toBe(1);
    expect(importContent('esto no es ajedrez').errors.length).toBe(1);
    expect(importContent('x'.repeat(MAX_IMPORT_BYTES + 1)).errors.length).toBe(
      1,
    );
    expect(
      (
        await importFiles([
          new File(['x'.repeat(MAX_IMPORT_BYTES + 1)], 'large.txt'),
        ])
      ).errors.length,
    ).toBe(1);
  });
});
