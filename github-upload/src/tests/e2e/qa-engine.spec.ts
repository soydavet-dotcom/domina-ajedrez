import { expect, test } from '@playwright/test';
import { Chess } from 'chessops/chess';
import { parseFen } from 'chessops/fen';
import { parseUci } from 'chessops/util';
import type { NormalMove } from 'chessops/types';
import type { EngineSnapshot } from '../../features/engine/types';
import { whiteScore } from '../../features/engine/presentation';

// Bounded rule assertions for test fixtures only. No move search is shipped to the app.
function legalMoves(pos: Chess): NormalMove[] {
  const result: NormalMove[] = [];
  for (const [from, dests] of pos.allDests())
    for (const to of dests)
      for (const promotion of [
        undefined,
        'queen',
        'rook',
        'bishop',
        'knight',
      ] as const) {
        const move = { from, to, promotion };
        if (pos.isLegal(move)) result.push(move);
      }
  return result;
}
const position = (fen: string) =>
  Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
function matesImmediately(pos: Chess) {
  return legalMoves(pos).some((move) => {
    const next = pos.clone();
    next.play(move);
    return next.isCheckmate();
  });
}
function verifyMateInTwo(pos: Chess, uci: string) {
  expect(matesImmediately(pos)).toBe(false);
  const move = parseUci(uci);
  expect(move && pos.isLegal(move)).toBeTruthy();
  pos.play(move!);
  const replies = legalMoves(pos);
  expect(replies.length).toBeGreaterThan(0);
  for (const reply of replies) {
    const next = pos.clone();
    next.play(reply);
    expect(matesImmediately(next)).toBe(true);
  }
}

test('Stockfish Full real: mates, táctica y signos de evaluación con ambos turnos', async ({
  page,
}, info) => {
  test.setTimeout(180000);
  await page.goto('/');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const cases = [
    { id: 'mate1-white', fen: '7k/8/5KQ1/8/8/8/8/8 w - - 0 1' },
    { id: 'mate1-black', fen: '8/8/8/8/8/5kq1/8/7K b - - 0 1' },
    { id: 'mate2', fen: '7k/8/8/5KQ1/8/8/8/8 w - - 0 1' },
    { id: 'capture-queen', fen: '4k3/8/8/8/8/8/4q3/4R1K1 w - - 0 1' },
    ...['w', 'b'].flatMap((turn) => [
      {
        id: `white-ahead-${turn}`,
        fen: `4k3/7p/8/8/8/8/P7/3QK3 ${turn} - - 0 1`,
      },
      {
        id: `black-ahead-${turn}`,
        fen: `3qk3/7p/8/8/8/8/P7/4K3 ${turn} - - 0 1`,
      },
    ]),
  ];
  const data = await page.evaluate(async (cases) => {
    const path = '/src/services/StockfishEngine.ts';
    const { StockfishEngine } = await import(/* @vite-ignore */ path);
    const engine = new StockfishEngine();
    const runs = [];
    try {
      for (const item of cases) {
        const result = await engine.analyse({
          sessionId: item.id,
          position: { type: 'fen', fen: item.fen },
          limit: { type: 'depth', depth: 12 },
          options: {
            threads: 2,
            hashMb: 32,
            multiPv: item.id.includes('ahead') ? 3 : 1,
          },
        });
        const snapshot: EngineSnapshot = engine.getSnapshot();
        runs.push({
          ...item,
          result,
          lines: snapshot.lines,
          variant: snapshot.variant,
          sessionId: snapshot.sessionId,
        });
      }
    } finally {
      await engine.dispose();
    }
    return runs;
  }, cases);
  for (const run of data) {
    expect(run.variant).toBe('full-multi');
    expect(run.sessionId).toBe(run.id);
    const root = position(run.fen);
    const move = parseUci(run.result.bestmove!);
    expect(move && root.isLegal(move)).toBeTruthy();
    for (const line of run.lines) {
      const pos = root.clone();
      for (const uci of line.pv ?? []) {
        const step = parseUci(uci);
        expect(step && pos.isLegal(step)).toBeTruthy();
        pos.play(step!);
      }
    }
    const primary = run.lines.find((line) => line.multipv === 1);
    expect(primary?.score).toBeDefined();
    if (run.id.startsWith('mate1')) {
      root.play(move!);
      expect(root.isCheckmate()).toBe(true);
      expect(primary?.score).toMatchObject({ type: 'mate', value: 1 });
    }
    if (run.id === 'mate2') {
      verifyMateInTwo(root, run.result.bestmove!);
      expect(primary?.score).toMatchObject({ type: 'mate', value: 2 });
    }
    if (run.id === 'capture-queen') {
      root.play(move!);
      expect(root.board.pieces('black', 'queen').size()).toBe(0);
    }
    if (run.id.includes('ahead')) {
      const score = whiteScore(primary!.score!, root.turn);
      expect(
        score.value * (run.id.startsWith('white') ? 1 : -1),
      ).toBeGreaterThan(0);
      expect(run.lines).toHaveLength(3);
      expect(new Set(run.lines.map((line) => line.pv?.[0])).size).toBe(3);
    }
  }
  expect(errors).toEqual([]);
  await info.attach('stockfish-real-cases', {
    body: JSON.stringify(data, null, 2),
    contentType: 'application/json',
  });
});
