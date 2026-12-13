import {
  Chess,
  castlingSide,
  equalsIgnoreMoves,
  normalizeMove,
} from 'chessops/chess';
import { chessgroundDests } from 'chessops/compat';
import { parseFen } from 'chessops/fen';
import { makeSan, makeSanAndPlay, parseSan } from 'chessops/san';
import type { NormalMove, SquareName } from 'chessops/types';
import {
  kingCastlesTo,
  makeSquare,
  makeUci,
  parseSquare,
  parseUci,
} from 'chessops/util';
import { chessFen } from '../../services/chessPosition';
import type { ImportEntry } from '../import-export/types';
import { readFen } from '../import-export/fen';
import { positionFen } from '../editor/position';

export const PROMOTION_ROLES = ['queen', 'rook', 'bishop', 'knight'] as const;
export type PromotionRole = (typeof PROMOTION_ROLES)[number];
export type DrawClaim = 'threefold' | 'fifty-move';

export interface AnalysisNode {
  chess: Chess;
  fen: string;
  parent: number | null;
  children: number[];
  label: string;
  san?: string;
  uci?: string;
  lastMove?: SquareName[];
  variation: number;
  claim?: { reason: DrawClaim; intendedSan?: string };
}

export interface AnalysisState {
  nodes: AnalysisNode[];
  cursor: number;
  title: string;
  pgnSource?: string;
  origin: 'position' | 'pgn';
  pendingPromotion: {
    from: SquareName;
    to: SquareName;
    roles: PromotionRole[];
  } | null;
  error: string | null;
}

export interface AnalysisStatus {
  check: boolean;
  terminal: boolean;
  message: string;
  repetitions: number;
  claims: DrawClaim[];
}

export type AnalysisAction =
  | { type: 'load'; state: AnalysisState }
  | {
      type: 'explore';
      moves: string[];
      fen: string;
      cursor?: number;
      root?: Chess;
    }
  | { type: 'attempt'; from: SquareName; to: SquareName }
  | { type: 'promote'; role: PromotionRole }
  | { type: 'cancel-promotion' }
  | { type: 'navigate'; cursor: number }
  | { type: 'claim'; uci?: string };

export function chessFromFen(fen: string): Chess {
  const metadata = readFen(fen);
  const setup = parseFen(
    positionFen({ ...metadata, halfmoves: 0, fullmoves: 1 }),
  ).unwrap();
  setup.halfmoves = metadata.halfmoves;
  setup.fullmoves = metadata.fullmoves;
  return Chess.fromSetup(setup).unwrap();
}

function rootNode(chess: Chess, label = 'Inicio del análisis'): AnalysisNode {
  return {
    chess,
    fen: chessFen(chess),
    parent: null,
    children: [],
    label,
    variation: 0,
  };
}

export function createAnalysis(fen: string): AnalysisState {
  return {
    nodes: [rootNode(chessFromFen(fen))],
    cursor: 0,
    title: 'Análisis de posición',
    origin: 'position',
    pendingPromotion: null,
    error: null,
  };
}

function makeNode(
  parent: AnalysisNode,
  move: NormalMove,
  parentIndex: number,
  variation: number,
): AnalysisNode {
  const normalized = normalizeMove(parent.chess, move);
  const side = castlingSide(parent.chess, move);
  const to = side ? kingCastlesTo(parent.chess.turn, side) : move.to;
  const chess = parent.chess.clone();
  const number = `${chess.fullmoves}${chess.turn === 'white' ? '.' : '...'}`;
  const san = makeSanAndPlay(chess, normalized);
  return {
    chess,
    fen: chessFen(chess),
    parent: parentIndex,
    children: [],
    san,
    uci: makeUci(normalized),
    label: `${number} ${san}`,
    variation,
    lastMove: [makeSquare(move.from), makeSquare(to)],
  };
}

export function analysisFromImport(
  entry: ImportEntry,
  cursor: number,
): AnalysisState {
  if (entry.errors.length || !entry.nodes.length || !entry.nodes[cursor])
    throw new Error('Partida importada inválida.');
  const state = createAnalysis(entry.nodes[0].fen);
  state.origin = 'pgn';
  state.pgnSource = entry.pgn;
  state.title = entry.label;
  state.nodes[0].label = 'Inicio de la partida';
  for (let index = 1; index < entry.nodes.length; index++) {
    const imported = entry.nodes[index];
    const parentIndex = imported.parent;
    if (parentIndex === null || !state.nodes[parentIndex])
      throw new Error('La partida tiene una rama sin padre.');
    const parent = state.nodes[parentIndex];
    const san =
      imported.san ?? imported.label.slice(imported.label.indexOf(' ') + 1);
    const move = parseSan(parent.chess, san);
    if (!move || !('from' in move) || !parent.chess.isLegal(move))
      throw new Error('Jugada importada ilegal.');
    const node = makeNode(parent, move, parentIndex, imported.variation);
    if (node.fen !== imported.fen)
      throw new Error('La jugada PGN no coincide con su posición FEN.');
    state.nodes.push(node);
    parent.children.push(index);
  }
  state.cursor = cursor;
  return state;
}

export function analysisPath(
  state: AnalysisState,
  cursor = state.cursor,
): AnalysisNode[] {
  const path: AnalysisNode[] = [];
  let index: number | null = cursor;
  while (index !== null) {
    const node: AnalysisNode = state.nodes[index];
    path.push(node);
    index = node.parent;
  }
  return path.reverse();
}

export function repetitionCount(
  state: AnalysisState,
  position = state.nodes[state.cursor].chess,
  includeNext = false,
): number {
  return (
    analysisPath(state).filter((node) =>
      equalsIgnoreMoves(node.chess, position),
    ).length + Number(includeNext)
  );
}

export function analysisStatus(state: AnalysisState): AnalysisStatus {
  const node = state.nodes[state.cursor];
  const pos = node.chess;
  const repetitions = repetitionCount(state);
  const base = {
    check: pos.isCheck(),
    repetitions,
    claims: [] as DrawClaim[],
    terminal: true,
  };
  if (pos.isCheckmate())
    return {
      ...base,
      message: `Jaque mate. Ganan ${pos.turn === 'white' ? 'negras' : 'blancas'}.`,
    };
  if (pos.isStalemate()) return { ...base, message: 'Tablas por ahogado.' };
  if (pos.isInsufficientMaterial())
    return { ...base, message: 'Tablas por material insuficiente.' };
  if (repetitions >= 5)
    return { ...base, message: 'Tablas automáticas por quíntuple repetición.' };
  if (pos.halfmoves >= 150)
    return {
      ...base,
      message: 'Tablas automáticas por la regla de 75 jugadas.',
    };
  if (node.claim)
    return {
      ...base,
      message: `Tablas reclamadas por ${node.claim.reason === 'threefold' ? 'triple repetición' : 'la regla de 50 jugadas'}${node.claim.intendedSan ? ` (jugada anunciada: ${node.claim.intendedSan})` : ''}.`,
    };
  const claims: DrawClaim[] = [];
  if (repetitions >= 3) claims.push('threefold');
  if (pos.halfmoves >= 100) claims.push('fifty-move');
  return {
    ...base,
    terminal: false,
    claims,
    message: base.check
      ? 'Jaque.'
      : `Juegan ${pos.turn === 'white' ? 'blancas' : 'negras'}.`,
  };
}

export function legalDestinations(
  state: AnalysisState,
): Map<SquareName, SquareName[]> {
  if (state.pendingPromotion || analysisStatus(state).terminal)
    return new Map();
  return chessgroundDests(state.nodes[state.cursor].chess);
}

function commitMove(state: AnalysisState, move: NormalMove): AnalysisState {
  const parent = state.nodes[state.cursor];
  if (!parent.chess.isLegal(move))
    return { ...state, pendingPromotion: null, error: 'Movimiento ilegal.' };
  const uci = makeUci(normalizeMove(parent.chess, move));
  const existing = parent.children.find(
    (index) => state.nodes[index].uci === uci,
  );
  if (existing !== undefined)
    return { ...state, cursor: existing, pendingPromotion: null, error: null };
  const variation = parent.variation + Number(parent.children.length > 0);
  const node = makeNode(parent, move, state.cursor, variation);
  const nodes = [...state.nodes];
  nodes[state.cursor] = {
    ...parent,
    children: [...parent.children, nodes.length],
  };
  nodes.push(node);
  return {
    ...state,
    nodes,
    cursor: nodes.length - 1,
    pendingPromotion: null,
    error: null,
  };
}

export function announcedClaims(
  state: AnalysisState,
): { uci: string; san: string; reason: DrawClaim }[] {
  if (state.pendingPromotion || analysisStatus(state).terminal) return [];
  const pos = state.nodes[state.cursor].chess;
  if (pos.halfmoves < 99 && analysisPath(state).length < 7) return [];
  const claims: { uci: string; san: string; reason: DrawClaim }[] = [];
  for (const [from, destinations] of pos.allDests()) {
    for (const to of destinations) {
      for (const promotion of [undefined, ...PROMOTION_ROLES]) {
        const move = { from, to, promotion };
        if (!pos.isLegal(move)) continue;
        const next = pos.clone();
        next.play(move);
        const reason =
          repetitionCount(state, next, true) >= 3
            ? 'threefold'
            : next.halfmoves >= 100
              ? 'fifty-move'
              : undefined;
        if (reason)
          claims.push({
            uci: makeUci(normalizeMove(pos, move)),
            san: makeSan(pos, move),
            reason,
          });
      }
    }
  }
  return claims;
}

export function analysisReducer(
  state: AnalysisState,
  action: AnalysisAction,
): AnalysisState {
  if (action.type === 'load') return action.state;
  if (action.type === 'explore') {
    if (
      (action.cursor !== undefined && action.cursor !== state.cursor) ||
      (action.root !== undefined && action.root !== state.nodes[0].chess) ||
      state.nodes[state.cursor].fen !== action.fen ||
      state.pendingPromotion
    )
      return state;
    let next = state;
    for (const uci of action.moves) {
      const move = parseUci(uci);
      if (
        !move ||
        !('from' in move) ||
        !next.nodes[next.cursor].chess.isLegal(move) ||
        analysisStatus(next).terminal
      )
        return state;
      next = commitMove(next, move);
    }
    return next;
  }

  if (action.type === 'navigate')
    return state.nodes[action.cursor]
      ? { ...state, cursor: action.cursor, pendingPromotion: null, error: null }
      : state;
  if (action.type === 'cancel-promotion')
    return { ...state, pendingPromotion: null, error: null };
  const status = analysisStatus(state);
  if (status.terminal)
    return {
      ...state,
      error:
        'Esta posición ha terminado. Retrocede para explorar otra variante.',
    };
  if (action.type === 'claim') {
    const announced = action.uci
      ? announcedClaims(state).find((claim) => claim.uci === action.uci)
      : undefined;
    const reason = action.uci ? announced?.reason : status.claims[0];
    if (!reason || state.pendingPromotion)
      return {
        ...state,
        error: 'No hay una reclamación de tablas válida para esta posición.',
      };
    const nodes = [...state.nodes];
    nodes[state.cursor] = {
      ...nodes[state.cursor],
      claim: { reason, intendedSan: announced?.san },
    };
    return { ...state, nodes, error: null };
  }
  if (action.type === 'promote') {
    const pending = state.pendingPromotion;
    if (!pending || !pending.roles.includes(action.role)) return state;
    return commitMove(state, {
      from: parseSquare(pending.from),
      to: parseSquare(pending.to),
      promotion: action.role,
    });
  }
  if (state.pendingPromotion) return state;
  const from = parseSquare(action.from);
  const to = parseSquare(action.to);
  const pos = state.nodes[state.cursor].chess;
  if (pos.isLegal({ from, to })) return commitMove(state, { from, to });
  const roles = PROMOTION_ROLES.filter((promotion) =>
    pos.isLegal({ from, to, promotion }),
  );
  if (roles.length)
    return {
      ...state,
      pendingPromotion: { from: action.from, to: action.to, roles },
      error: null,
    };
  return {
    ...state,
    error:
      'Movimiento ilegal: el rey debe quedar a salvo y debe respetarse el turno.',
  };
}
