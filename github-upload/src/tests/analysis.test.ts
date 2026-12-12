import { describe, expect, it } from 'vitest';
import { INITIAL_FEN, parseFen } from 'chessops/fen';
import { equalsIgnoreMoves } from 'chessops/chess';
import { parseSan } from 'chessops/san';
import { makeSquare, parseSquare } from 'chessops/util';
import {
  analysisFromImport,
  analysisPath,
  analysisReducer,
  analysisStatus,
  announcedClaims,
  chessFromFen,
  createAnalysis,
  legalDestinations,
  repetitionCount,
  type AnalysisState,
  type PromotionRole,
} from '../features/analysis/analysisState';
import { importContent } from '../features/import-export/importContent';

function play(state: AnalysisState, san: string): AnalysisState {
  const move = parseSan(state.nodes[state.cursor].chess, san);
  if (!move || !('from' in move))
    throw new Error(`SAN ilegal en la prueba: ${san}`);
  let next = analysisReducer(state, {
    type: 'attempt',
    from: makeSquare(move.from),
    to: makeSquare(move.to),
  });
  if (move.promotion)
    next = analysisReducer(next, {
      type: 'promote',
      role: move.promotion as PromotionRole,
    });
  return next;
}

const current = (state: AnalysisState) => state.nodes[state.cursor];
const root = (fen: string) => createAnalysis(fen);

describe('jugadas legales y FEN de análisis', () => {
  it('anuncia 20 jugadas iniciales y rechaza turno o destino ilegal', () => {
    const state = createAnalysis(INITIAL_FEN);
    expect([...legalDestinations(state).values()].flat()).toHaveLength(20);
    expect(legalDestinations(state).get('e2')).toEqual(['e3', 'e4']);
    for (const [from, to] of [
      ['e2', 'e5'],
      ['e7', 'e5'],
      ['e1', 'e2'],
    ] as const) {
      const next = analysisReducer(state, { type: 'attempt', from, to });
      expect(next.cursor).toBe(0);
      expect(current(next).fen).toBe(INITIAL_FEN);
      expect(next.error).toBeTruthy();
    }
  });
  it('mueve peones/caballos, captura y actualiza todos los campos sin mutar padres', () => {
    const initial = createAnalysis(INITIAL_FEN);
    let state = play(initial, 'e4');
    expect(current(state).fen).toBe(
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
    );
    state = play(play(play(state, 'd5'), 'exd5'), 'Nf6');
    expect(current(state).san).toBe('Nf6');
    expect(current(state).chess.board.occupied.size()).toBe(31);
    expect(current(state).fen.split(' ').slice(1)).toEqual([
      'w',
      'KQkq',
      '-',
      '1',
      '3',
    ]);
    expect(current(initial).fen).toBe(INITIAL_FEN);
    expect(
      analysisPath(state)
        .map((node) => node.san)
        .slice(1),
    ).toEqual(['e4', 'd5', 'exd5', 'Nf6']);
  });
  it.each([
    ['8/8/7k/8/8/2B5/8/K7 w - - 0 1', 'Bd4', 'd4', 'bishop'],
    ['7k/8/8/8/8/8/8/K2R4 w - - 0 1', 'Rd5', 'd5', 'rook'],
    ['7k/8/8/8/8/8/8/K2Q4 w - - 0 1', 'Qd5', 'd5', 'queen'],
    ['7k/8/8/8/8/8/P7/K7 w - - 0 1', 'Kb1', 'b1', 'king'],
  ])(
    'mueve una pieza mediante Chessops: %s %s',
    (fen, san, destination, role) => {
      // Add a black pawn in the bishop case to avoid an already dead position.
      const source = role === 'bishop' ? fen.replace('8/8/7k', '8/p7/7k') : fen;
      const state = play(root(source), san);
      expect(
        current(state).chess.board.get(parseSquare(destination)!)?.role,
      ).toBe(role);
      expect(current(state).san?.startsWith(san)).toBe(true);
      expect(current(state).fen).not.toBe(source);
    },
  );
  it('impide mover una pieza clavada y solo permite escapar del jaque', () => {
    const pinned = root('k3r3/8/8/8/8/8/4R3/4K3 w - - 0 1');
    expect(legalDestinations(pinned).get('e2')).not.toContain('d2');
    expect(
      analysisReducer(pinned, { type: 'attempt', from: 'e2', to: 'd2' }).cursor,
    ).toBe(0);
    const checked = root('k3r3/8/8/8/8/8/8/4K3 w - - 0 1');
    expect(analysisStatus(checked).check).toBe(true);
    expect(legalDestinations(checked).get('e1')).not.toContain('e2');
    expect(analysisStatus(play(checked, 'Kd1')).check).toBe(false);
  });
  it('el FEN conserva contadores sin truncarlos al pasar de 9999 a 10000', () => {
    const state = play(root('4k3/8/8/8/8/8/P7/4K3 b - - 0 9999'), 'Kf7');
    expect(current(state).fen.split(' ').slice(-2)).toEqual(['1', '10000']);
  });
});

describe('enroque', () => {
  it.each([
    ['w', 'e1', 'g1', 'O-O', 'R4RK1', 'kq'],
    ['w', 'e1', 'c1', 'O-O-O', '2KR3R', 'kq'],
    ['b', 'e8', 'g8', 'O-O', 'r4rk1', 'KQ'],
    ['b', 'e8', 'c8', 'O-O-O', '2kr3r', 'KQ'],
  ] as const)(
    'enroca %s %s-%s y actualiza torre/derechos',
    (turn, from, to, san, row, rights) => {
      const state = analysisReducer(
        root(`r3k2r/8/8/8/8/8/8/R3K2R ${turn} KQkq - 0 1`),
        { type: 'attempt', from, to },
      );
      expect(current(state).san).toBe(san);
      expect(
        current(state).fen.split(' ')[0].split('/')[turn === 'w' ? 7 : 0],
      ).toBe(row);
      expect(current(state).fen.split(' ')[2]).toBe(rights);
      expect(current(state).lastMove).toEqual([from, to]);
    },
  );
  it('no permite enrocar con jaque, a través de jaque o sin derecho', () => {
    for (const fen of [
      '4k2r/8/8/8/2b5/8/8/4K2R w K - 0 1',
      '4r1k1/8/8/8/8/8/8/4K2R w K - 0 1',
      '4k3/8/8/8/8/8/8/4K2R w - - 0 1',
    ])
      expect(
        analysisReducer(root(fen), { type: 'attempt', from: 'e1', to: 'g1' })
          .cursor,
      ).toBe(0);
  });
  it('mover y devolver una torre no recupera su derecho de enroque', () => {
    let state = root('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    for (const san of ['Rh2', 'Rh7', 'Rh1', 'Rh8']) state = play(state, san);
    expect(current(state).fen.split(' ')[2]).toBe('Qq');
  });
  it('capturar una torre elimina también su derecho de enroque', () => {
    const state = play(root('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'), 'Rxa8+');
    expect(current(state).fen.split(' ')[2]).toBe('Kk');
    expect(current(state).chess.halfmoves).toBe(0);
  });
});

describe('captura al paso y coronaciones', () => {
  it('captura al paso quitando el peón de la casilla correcta', () => {
    const state = play(root('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2'), 'exd6');
    expect(current(state).fen).toBe('4k3/8/3P4/8/8/8/8/4K3 b - - 0 2');
    expect(current(state).san).toBe('exd6');
  });
  it('captura al paso con negras y actualiza el número de jugada', () => {
    const state = play(root('4k3/8/8/8/3pP3/8/8/4K3 b - e3 0 2'), 'dxe3');
    expect(current(state).fen).toBe('4k3/8/8/8/8/4p3/8/4K3 w - - 0 3');
  });
  it('el derecho al paso caduca y no puede exponer al propio rey', () => {
    let state = root('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2');
    state = play(state, 'Kf2');
    expect(current(state).fen.split(' ')[3]).toBe('-');
    const pinned = root('7k/8/8/r4pPK/8/8/8/8 w - f6 0 1');
    expect(legalDestinations(pinned).get('g5')).not.toContain('f6');
  });
  it.each(['queen', 'rook', 'bishop', 'knight'] as const)(
    'exige elegir y permite subcoronar a %s',
    (role) => {
      const initial = root('7k/P7/8/8/8/8/8/4K3 w - - 0 1');
      const pending = analysisReducer(initial, {
        type: 'attempt',
        from: 'a7',
        to: 'a8',
      });
      expect(pending.pendingPromotion?.roles).toContain(role);
      expect(pending.cursor).toBe(0);
      expect(current(pending).fen).toBe(current(initial).fen);
      const state = analysisReducer(pending, { type: 'promote', role });
      expect(current(state).chess.board.get(56)?.role).toBe(role);
      expect(state.pendingPromotion).toBeNull();
      expect(current(state).fen.split(' ').slice(-2)).toEqual(['0', '1']);
    },
  );
  it('permite cancelar y coronar con captura para negras', () => {
    const initial = root('4k3/8/8/8/8/8/1p6/R3K3 b - - 0 1');
    const pending = analysisReducer(initial, {
      type: 'attempt',
      from: 'b2',
      to: 'a1',
    });
    expect(analysisReducer(pending, { type: 'cancel-promotion' }).nodes).toBe(
      initial.nodes,
    );
    const state = analysisReducer(pending, { type: 'promote', role: 'queen' });
    expect(current(state).chess.board.get(0)).toMatchObject({
      role: 'queen',
      color: 'black',
    });
    expect(current(state).san).toBe('bxa1=Q+');
  });
});

describe('árbol SAN y navegación', () => {
  it('conserva variantes, padres, metadatos y reutiliza la misma continuación', () => {
    let state = play(play(root(INITIAL_FEN), 'e4'), 'e5');
    const leaf = state.cursor;
    const leafFen = current(state).fen;
    state = analysisReducer(state, { type: 'navigate', cursor: 0 });
    state = play(state, 'd4');
    expect(state.nodes[0].children).toEqual([1, 3]);
    expect(current(state).variation).toBe(1);
    expect(state.nodes[leaf].fen).toBe(leafFen);
    state = analysisReducer(state, { type: 'navigate', cursor: 0 });
    state = play(state, 'e4');
    expect(state.cursor).toBe(1);
    expect(state.nodes).toHaveLength(4);
    expect(parseFen(current(state).fen).isOk).toBe(true);
  });
});

describe('finales y tablas', () => {
  it.each([
    ['7k/6Q1/6K1/8/8/8/8/8 b - - 0 1', 'Jaque mate'],
    ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'ahogado'],
    ['4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'material insuficiente'],
    ['4k3/8/8/8/8/8/8/2B1K3 w - - 0 1', 'material insuficiente'],
    ['4k3/8/8/8/8/8/8/2N1K3 w - - 0 1', 'material insuficiente'],
    ['4k3/8/8/8/8/8/8/R3K3 w - - 150 76', '75 jugadas'],
  ])(
    'detecta una posición terminal y bloquea nuevos movimientos: %s',
    (fen, message) => {
      const state = root(fen);
      expect(analysisStatus(state).message).toContain(message);
      expect(analysisStatus(state).terminal).toBe(true);
      expect(legalDestinations(state).size).toBe(0);
    },
  );
  it('genera SAN de mate y le da prioridad sobre las 75 jugadas', () => {
    const state = play(root('7k/8/5KQ1/8/8/8/8/8 w - - 149 76'), 'Qg7#');
    expect(current(state).san).toBe('Qg7#');
    expect(current(state).chess.halfmoves).toBe(150);
    expect(analysisStatus(state).message).toContain('Jaque mate');
  });
  it('aplica la regla automática al alcanzar 150 medias jugadas', () => {
    const state = play(root('4k3/8/8/8/8/8/P7/R3K3 w - - 149 76'), 'Kf1');
    expect(analysisStatus(state).message).toContain('75 jugadas');
    expect(current(state).fen.split(' ').slice(-2)).toEqual(['150', '76']);
  });
  it('las 50 jugadas requieren reclamación y la jugada de peón reinicia el contador', () => {
    let state = root('4k3/8/8/8/8/8/P7/R3K3 w - - 100 51');
    expect(analysisStatus(state).terminal).toBe(false);
    expect(analysisStatus(state).claims).toContain('fifty-move');
    expect(
      analysisStatus(analysisReducer(state, { type: 'claim' })).message,
    ).toContain('50 jugadas');
    state = play(state, 'a3');
    expect(analysisStatus(state).claims).toEqual([]);
    expect(current(state).chess.halfmoves).toBe(0);
  });
  it('permite reclamar con una jugada anunciada sin ejecutarla ni modificar el FEN', () => {
    const initial = root('4k3/8/8/8/8/8/P7/R3K3 w - - 99 51');
    const choice = announcedClaims(initial).find(
      (claim) => claim.san === 'Kf1',
    );
    expect(choice?.reason).toBe('fifty-move');
    const state = analysisReducer(initial, { type: 'claim', uci: choice!.uci });
    expect(current(state).fen).toBe(current(initial).fen);
    expect(analysisStatus(state).terminal).toBe(true);
    expect(analysisStatus(state).message).toContain('jugada anunciada: Kf1');
  });
  it('cuenta la rama, distingue reclamación triple y tablas quíntuples', () => {
    let state = root(INITIAL_FEN);
    for (let round = 0; round < 4; round++) {
      for (const san of ['Nf3', 'Nf6', 'Ng1', 'Ng8']) state = play(state, san);
      expect(repetitionCount(state)).toBe(round + 2);
      if (round === 1) {
        expect(analysisStatus(state).claims).toContain('threefold');
        expect(
          analysisStatus(analysisReducer(state, { type: 'claim' })).terminal,
        ).toBe(true);
      }
    }
    expect(analysisStatus(state).message).toContain('quíntuple');
    state = analysisReducer(state, { type: 'navigate', cursor: 0 });
    state = play(state, 'd4');
    expect(repetitionCount(state)).toBe(1);
  });
  it('conserva historia PGN intermedia y no inventa historia a partir de una FEN', () => {
    const entry = importContent('1.Nf3 Nf6 2.Ng1 Ng8 3.Nf3 Nf6 4.Ng1 Ng8 *')
      .entries[0];
    const pgn = analysisFromImport(entry, 8);
    expect(repetitionCount(pgn)).toBe(3);
    expect(
      repetitionCount(analysisReducer(pgn, { type: 'navigate', cursor: 4 })),
    ).toBe(2);
    expect(repetitionCount(root(current(pgn).fen))).toBe(1);
    const before = analysisReducer(pgn, { type: 'navigate', cursor: 7 });
    const claim = announcedClaims(before).find((item) => item.san === 'Ng8');
    expect(claim?.reason).toBe('threefold');
    expect(
      current(analysisReducer(before, { type: 'claim', uci: claim!.uci })).fen,
    ).toBe(current(before).fen);
  });
  it('conserva los contadores de un PGN incluso después del límite automático', () => {
    const entry = importContent(
      '[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/P7/R3K3 w - - 149 76"]\n76. Kf1 Kf7 *',
    ).entries[0];
    expect(entry.errors).toEqual([]);
    const state = analysisFromImport(entry, 2);
    expect(current(state).chess.halfmoves).toBe(151);
    expect(current(state).fen.split(' ').slice(-2)).toEqual(['151', '77']);
  });
  it('compara derechos de enroque y solo capturas al paso realmente legales', () => {
    const castle = chessFromFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    const noRights = chessFromFen('r3k2r/8/8/8/8/8/8/R3K2R w - - 99 31');
    expect(equalsIgnoreMoves(castle, noRights)).toBe(false);
    for (const [fen, equivalent] of [
      ['4k3/8/8/8/4P3/8/8/4K3 b - e3 0 1', true],
      ['4k3/8/8/8/3pP3/8/8/4K3 b - e3 0 1', false],
      ['7k/8/8/r4pPK/8/8/8/8 w - f6 0 1', true],
    ] as const) {
      const position = chessFromFen(fen);
      const withoutEp = position.clone();
      withoutEp.epSquare = undefined;
      expect(equalsIgnoreMoves(position, withoutEp)).toBe(equivalent);
    }
  });
});
