import { describe, expect, it } from 'vitest';
import { INITIAL_FEN } from 'chessops/fen';
import {
  analysisReducer,
  createAnalysis,
} from '../features/analysis/analysisState';
import {
  bestArrow,
  pvMoves,
  scoreLabel,
  whiteScore,
  whiteShare,
} from '../features/engine/presentation';

describe('Presentación de análisis', () => {
  it('convierte centipeones, mates y límites desde el turno hacia blancas', () => {
    expect(scoreLabel({ type: 'cp', value: 250 }, 'white')).toBe('+2.50');
    expect(scoreLabel({ type: 'cp', value: 250 }, 'black')).toBe('-2.50');
    expect(scoreLabel({ type: 'mate', value: -3 }, 'black')).toBe('M+3');
    expect(
      scoreLabel({ type: 'cp', value: 250, bound: 'lowerbound' }, 'black'),
    ).toBe('≤ -2.50');
    expect(
      whiteScore({ type: 'cp', value: -250, bound: 'upperbound' }, 'black'),
    ).toEqual({ type: 'cp', value: 250, bound: 'lowerbound' });
    expect(whiteShare({ type: 'mate', value: 2 }, 'black')).toBe(0);
    expect(whiteShare(undefined, 'white')).toBe(50);
    expect(whiteShare({ type: 'cp', value: 250 }, 'white')).toBeGreaterThan(50);
  });
  it('conserva signo y sentido de cotas en la matriz de colores y tipos UCI', () => {
    for (const turn of ['white', 'black'] as const)
      for (const type of ['cp', 'mate'] as const)
        for (const value of [-250, 250])
          for (const bound of [
            undefined,
            'lowerbound',
            'upperbound',
          ] as const) {
            const score = { type, value, bound };
            const converted = whiteScore(score, turn);
            expect(converted.value).toBe(turn === 'white' ? value : -value);
            const expectedBound =
              turn === 'black' && bound
                ? bound === 'lowerbound'
                  ? 'upperbound'
                  : 'lowerbound'
                : bound;
            expect(converted.bound).toBe(expectedBound);
            const label = scoreLabel(score, turn);
            expect(label.startsWith('\u2265 ')).toBe(
              expectedBound === 'lowerbound',
            );
            expect(label.startsWith('\u2264 ')).toBe(
              expectedBound === 'upperbound',
            );
          }
  });
  it('explora prefijos SAN de forma atómica, conserva ramas y rechaza resultados obsoletos', () => {
    const state = createAnalysis(INITIAL_FEN);
    const moves = ['e2e4', 'e7e5', 'g1f3'];
    expect(
      pvMoves(state.nodes[0].chess, moves).map((move) => move.label),
    ).toEqual(['1. e4', 'e5', '2. Nf3']);
    const next = analysisReducer(state, {
      type: 'explore',
      moves,
      fen: INITIAL_FEN,
    });
    expect(next.cursor).toBe(3);
    expect(next.nodes[3].san).toBe('Nf3');
    expect(
      analysisReducer(next, { type: 'explore', moves, fen: INITIAL_FEN }),
    ).toBe(next);
    expect(
      analysisReducer(state, {
        type: 'explore',
        moves: ['e2e4', 'e2e3'],
        fen: INITIAL_FEN,
      }),
    ).toBe(state);
    const branch = analysisReducer(
      { ...next, cursor: 0 },
      { type: 'explore', moves: ['d2d4'], fen: INITIAL_FEN },
    );
    expect(branch.nodes[0].children).toHaveLength(2);
  });
  it('rechaza acciones de otra raíz o cursor aunque la FEN coincida', () => {
    const state = createAnalysis(INITIAL_FEN);
    const other = createAnalysis(INITIAL_FEN);
    expect(
      analysisReducer(state, {
        type: 'explore',
        moves: ['e2e4'],
        fen: INITIAL_FEN,
        cursor: 1,
      }),
    ).toBe(state);
    expect(
      analysisReducer(state, {
        type: 'explore',
        moves: ['e2e4'],
        fen: INITIAL_FEN,
        root: other.nodes[0].chess,
      }),
    ).toBe(state);
  });
  it('usa SAN para coronaciones y flechas de enroque, y no dibuja jugadas ilegales', () => {
    const castle = createAnalysis('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    expect(bestArrow(castle.nodes[0].chess, 'e1h1')[0]).toMatchObject({
      orig: 'e1',
      dest: 'g1',
    });
    expect(bestArrow(castle.nodes[0].chess, 'a1a8')).toHaveLength(1);
    expect(bestArrow(castle.nodes[0].chess, 'e1e8')).toEqual([]);
    const promotion = createAnalysis('7k/P7/8/8/8/8/8/7K w - - 0 1');
    expect(pvMoves(promotion.nodes[0].chess, ['a7a8n'])[0].san).toBe('a8=N');
  });
});
