import { describe, expect, it } from 'vitest';
import { INITIAL_FEN } from 'chessops/fen';
import {
  analysisReducer,
  createAnalysis,
} from '../features/analysis/analysisState';
import { emptyPosition } from '../features/editor/position';
import {
  backupJson,
  exportPgn,
  parseBackup,
  restoreHistory,
  shareUrl,
  sharedFen,
  storeHistory,
  validateEntry,
  validateSession,
  LIBRARY_KEY,
} from '../features/library/model';
import { readLibrary, writeLibrary } from '../features/library/storage';
import { readPgn } from '../features/import-export/pgn';
const entry = () => {
  const state = analysisReducer(createAnalysis(INITIAL_FEN), {
    type: 'explore',
    moves: ['e2e4', 'e7e5'],
    fen: INITIAL_FEN,
  });
  return validateEntry({
    id: 'test-1',
    name: 'Española',
    fen: state.nodes[state.cursor].fen,
    pgn: exportPgn(state),
    history: storeHistory(state),
    createdAt: '2026-12-12T12:00:00Z',
    modifiedAt: '2026-12-12T12:00:01Z',
    notes: 'Idea: desarrollar piezas.',
    evaluation: {
      fen: state.nodes[state.cursor].fen,
      score: { type: 'cp', value: 25 },
      engine: 'Stockfish 19 Full',
      version: '19.0.2',
      depth: 12,
      recordedAt: '2026-12-12T12:00:01Z',
    },
  });
};
describe('Biblioteca local', () => {
  it('recupera historial, cursor, ramas, PGN y evaluación sin inventar jugadas', () => {
    const item = entry();
    const state = restoreHistory(item.history);
    expect(state.cursor).toBe(2);
    expect(state.nodes[2].san).toBe('e5');
    const branch = analysisReducer(
      { ...state, cursor: 0 },
      { type: 'explore', moves: ['d2d4'], fen: INITIAL_FEN },
    );
    const round = restoreHistory(storeHistory(branch));
    expect(round.nodes[0].children).toHaveLength(2);
    expect(exportPgn(round)).toMatch(/\(\s*1\. d4\s*\)/);
    expect(readPgn(exportPgn(round), 'test')[0].errors).toEqual([]);
    expect(parseBackup(backupJson([item]))).toEqual([item]);
  });
  it('genera SetUp/FEN para raíces importadas y conserva el turno negro', () => {
    const state = createAnalysis('r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 23');
    const moved = analysisReducer(state, {
      type: 'explore',
      moves: ['e8g8'],
      fen: state.nodes[0].fen,
    });
    const pgn = exportPgn(moved);
    expect(pgn).toContain('[SetUp "1"]');
    expect(pgn).toContain('23... O-O');
    expect(readPgn(pgn, 'test')[0].errors).toEqual([]);
  });
  it('rechaza JSON parcial, FEN inconsistente, PGN incompatible y evaluación de otra posición', () => {
    const item = entry();
    expect(() => parseBackup('{')).toThrow();
    expect(() =>
      parseBackup(JSON.stringify({ version: 2, positions: [] })),
    ).toThrow();
    expect(() =>
      parseBackup(
        JSON.stringify({
          version: 1,
          positions: [item, { ...item, id: 'other', fen: INITIAL_FEN }],
        }),
      ),
    ).toThrow('FEN');
    expect(() => validateEntry({ ...item, pgn: '1. d4 *' })).toThrow('PGN');
    expect(() =>
      validateEntry({
        ...item,
        evaluation: { ...item.evaluation, fen: INITIAL_FEN },
      }),
    ).toThrow('otra posición');
    expect(() => parseBackup(backupJson([item, item]))).toThrow('duplicados');
    expect(() =>
      restoreHistory({
        ...item.history,
        nodes: [{ parent: null }, { parent: 0, uci: 'e2e5' }],
      }),
    ).toThrow('ilegal');
  });
  it('no reemplaza el almacenamiento si la copia es inválida o falla la escritura', () => {
    let raw = backupJson([entry()]);
    const storage = {
      getItem: () => raw,
      setItem: (_key: string, value: string) => {
        raw = value;
      },
    };
    expect(readLibrary(storage)).toHaveLength(1);
    expect(() => writeLibrary(storage, [{ ...entry(), name: '' }])).toThrow();
    expect(readLibrary(storage)).toHaveLength(1);
    const blocked = {
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError');
      },
    };
    expect(() => writeLibrary(blocked, [entry()])).toThrow();
    expect(JSON.parse(raw).positions[0].id).toBe('test-1');
    expect(LIBRARY_KEY).toBe('domina.positions.v1');
  });
  it('comparte únicamente FEN y valida enlaces con parámetros repetidos o maliciosos', () => {
    const url = new URL(shareUrl(INITIAL_FEN, 'https://example.test/'));
    expect(url.search).toBe('');
    expect(sharedFen(url.hash)).toBe(INITIAL_FEN);
    expect(url.hash).toContain('%2F');
    expect(() => sharedFen('#fen=javascript%3Aalert(1)')).toThrow();
    expect(() => sharedFen('#fen=x&fen=y')).toThrow();
    expect(sharedFen('')).toBeNull();
  });
  it('restaura borradores incompletos sin permitirlos como posiciones guardadas', () => {
    const session = validateSession({
      version: 1,
      mode: 'editor',
      orientation: 'black',
      coordinates: false,
      editor: emptyPosition(),
      history: storeHistory(createAnalysis(INITIAL_FEN)),
      name: 'Borrador',
      notes: '',
      activeId: null,
      evaluation: null,
    });
    expect(session.editor.boardFen).toBe('8/8/8/8/8/8/8/8');
    expect(session.orientation).toBe('black');
    expect(() =>
      validateEntry({ ...entry(), fen: '8/8/8/8/8/8/8/8 w - - 0 1' }),
    ).toThrow();
  });
});
