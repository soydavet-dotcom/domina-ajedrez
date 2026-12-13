import { INITIAL_FEN, parseBoardFen } from 'chessops/fen';
import {
  ChildNode,
  Node,
  makePgn,
  parsePgn,
  type PgnNodeData,
} from 'chessops/pgn';
import {
  announcedClaims,
  analysisReducer,
  createAnalysis,
  type AnalysisState,
  type DrawClaim,
} from '../analysis/analysisState';
import { positionFen, type EditorPosition } from '../editor/position';
import { readFen } from '../import-export/fen';
import { readPgn } from '../import-export/pgn';
import type { EngineScore } from '../engine/types';

export const LIBRARY_KEY = 'domina.positions.v1';
export const SESSION_KEY = 'domina.workspace.v1';
export const MAX_BACKUP_BYTES = 8_000_000;
export interface StoredHistory {
  rootFen: string;
  cursor: number;
  title: string;
  origin: 'position' | 'pgn';
  pgnSource?: string;
  nodes: {
    parent: number | null;
    uci?: string;
    claim?: { reason: DrawClaim; intendedSan?: string };
  }[];
}
export interface SavedEvaluation {
  fen: string;
  score: EngineScore;
  engine: string;
  version: string;
  depth: number;
  recordedAt: string;
}
export interface LibraryPosition {
  id: string;
  name: string;
  fen: string;
  pgn: string | null;
  history: StoredHistory;
  createdAt: string;
  modifiedAt: string;
  notes: string;
  evaluation: SavedEvaluation | null;
}
export interface WorkspaceSession {
  version: 1;
  mode: 'editor' | 'analysis';
  orientation: 'white' | 'black';
  coordinates: boolean;
  editor: EditorPosition;
  history: StoredHistory;
  name: string;
  notes: string;
  activeId: string | null;
  evaluation: SavedEvaluation | null;
}
export const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Se esperaba un objeto JSON.');
  return value as Record<string, unknown>;
};
export function text(value: unknown, max = 2000): string {
  if (typeof value !== 'string' || value.length > max)
    throw new Error('Texto ausente o demasiado largo.');
  return value;
}
const integer = (value: unknown, min: number, max: number): number => {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < min ||
    value > max
  )
    throw new Error('Índice o número inválido.');
  return value;
};
const date = (value: unknown) => {
  const result = text(value, 40);
  if (!Number.isFinite(Date.parse(result))) throw new Error('Fecha inválida.');
  return result;
};
export function storeHistory(state: AnalysisState): StoredHistory {
  return {
    rootFen: state.nodes[0].fen,
    cursor: state.cursor,
    title: state.title.slice(0, 500),
    origin: state.origin,
    pgnSource: state.pgnSource,
    nodes: state.nodes.map((node) => ({
      parent: node.parent,
      uci: node.uci,
      claim: node.claim,
    })),
  };
}
export function restoreHistory(value: unknown): AnalysisState {
  const data = object(value);
  const rootFen = text(data.rootFen, 200);
  let state = createAnalysis(rootFen);
  if (
    !Array.isArray(data.nodes) ||
    data.nodes.length < 1 ||
    data.nodes.length > 10000
  )
    throw new Error('Historial ausente o demasiado grande.');
  const first = object(data.nodes[0]);
  if (first.parent !== null || first.uci !== undefined)
    throw new Error('Raíz de historial inválida.');
  for (let index = 1; index < data.nodes.length; index++) {
    const node = object(data.nodes[index]);
    const parent = integer(node.parent, 0, index - 1);
    state = { ...state, cursor: parent };
    const next = analysisReducer(state, {
      type: 'explore',
      moves: [text(node.uci, 5)],
      fen: state.nodes[parent].fen,
    });
    if (next === state || next.nodes.length !== index + 1)
      throw new Error('El historial contiene una jugada ilegal o duplicada.');
    state = next;
  }
  // Reapply and verify draw claims after reconstructing the observed paths.
  for (let index = 0; index < data.nodes.length; index++) {
    const node = object(data.nodes[index]);
    if (node.claim === undefined) continue;
    const claim = object(node.claim);
    if (!['threefold', 'fifty-move'].includes(String(claim.reason)))
      throw new Error('Reclamación inválida.');
    state = { ...state, cursor: index };
    const intended =
      claim.intendedSan === undefined ? undefined : text(claim.intendedSan, 40);
    // Intended claims are found through the same rules used by the analysis UI.
    const uci = intended
      ? announcedClaims(state).find(
          (item) => item.san === intended && item.reason === claim.reason,
        )?.uci
      : undefined;
    if (intended && !uci) throw new Error('Reclamación anunciada inválida.');
    const claimed = analysisReducer(state, { type: 'claim', uci });
    if (
      claimed.nodes[index].claim?.reason !== claim.reason ||
      state.nodes[index].children.length
    )
      throw new Error('Reclamación inconsistente.');
    state = claimed;
  }
  state.cursor = integer(data.cursor, 0, state.nodes.length - 1);
  state.title = text(data.title, 500);
  if (data.origin !== 'position' && data.origin !== 'pgn')
    throw new Error('Origen del historial inválido.');
  state.origin = data.origin;
  if (data.pgnSource !== undefined) {
    const source = text(data.pgnSource, 1_048_576);
    const games = readPgn(source, 'biblioteca');
    if (
      games.length !== 1 ||
      games[0].errors.length ||
      games[0].nodes[0].fen !== state.nodes[0].fen
    )
      throw new Error('PGN original incompatible.');
    state.pgnSource = source;
  }
  return state;
}
export function exportPgn(state: AnalysisState): string {
  const headers = state.pgnSource
    ? new Map(parsePgn(state.pgnSource)[0]?.headers)
    : new Map<string, string>();
  headers.set('Result', '*');
  if (state.nodes[0].fen !== INITIAL_FEN) {
    headers.set('SetUp', '1');
    headers.set('FEN', state.nodes[0].fen);
  } else {
    headers.delete('SetUp');
    headers.delete('FEN');
  }
  const root = new Node<PgnNodeData>();
  const nodes: Node<PgnNodeData>[] = [root];
  for (let index = 1; index < state.nodes.length; index++) {
    const node = state.nodes[index];
    const child = new ChildNode<PgnNodeData>({ san: node.san! });
    nodes[node.parent!].children.push(child);
    nodes.push(child);
  }
  return makePgn({ headers, moves: root });
}
export function validateEvaluation(
  value: unknown,
  fen: string,
): SavedEvaluation | null {
  if (value === null || value === undefined) return null;
  const data = object(value);
  if (data.fen !== fen)
    throw new Error('La evaluación pertenece a otra posición.');
  const raw = object(data.score);
  if (
    !['cp', 'mate'].includes(String(raw.type)) ||
    typeof raw.value !== 'number' ||
    !Number.isSafeInteger(raw.value)
  )
    throw new Error('Evaluación inválida.');
  if (
    raw.bound !== undefined &&
    !['lowerbound', 'upperbound'].includes(String(raw.bound))
  )
    throw new Error('Cota inválida.');
  return {
    fen,
    score: {
      type: raw.type as 'cp' | 'mate',
      value: raw.value,
      bound: raw.bound as EngineScore['bound'],
    },
    engine: text(data.engine, 200),
    version: text(data.version, 80),
    depth: integer(data.depth, 0, 128),
    recordedAt: date(data.recordedAt),
  };
}
export function validateEntry(value: unknown): LibraryPosition {
  const data = object(value);
  const history = restoreHistory(data.history);
  const fen = positionFen(readFen(text(data.fen, 200)));
  if (history.nodes[history.cursor].fen !== fen)
    throw new Error('La FEN no coincide con el historial.');
  const name = text(data.name, 200).trim();
  if (!name) throw new Error('El nombre no puede estar vacío.');
  const id = text(data.id, 100);
  if (!/^[\w-]{1,100}$/.test(id)) throw new Error('Identificador inválido.');
  const pgn = data.pgn === null ? null : text(data.pgn, 1_048_576);
  if (pgn !== null && pgn !== exportPgn(history))
    throw new Error('El PGN no coincide con el historial.');
  const createdAt = date(data.createdAt),
    modifiedAt = date(data.modifiedAt);
  if (Date.parse(modifiedAt) < Date.parse(createdAt))
    throw new Error('Orden de fechas inválido.');
  return {
    id,
    name,
    fen,
    pgn,
    history: storeHistory(history),
    createdAt,
    modifiedAt,
    notes: text(data.notes, 100000),
    evaluation: validateEvaluation(data.evaluation, fen),
  };
}
export function parseBackup(raw: string): LibraryPosition[] {
  if (new Blob([raw]).size > MAX_BACKUP_BYTES)
    throw new Error('La copia supera 8 MB.');
  const data = object(JSON.parse(raw));
  if (
    data.version !== 1 ||
    !Array.isArray(data.positions) ||
    data.positions.length > 1000
  )
    throw new Error('Formato o versión de biblioteca no admitidos.');
  const totalNodes = data.positions.reduce((count: number, item: unknown) => {
    const nodes = object(object(item).history).nodes;
    if (!Array.isArray(nodes)) throw new Error('Historial inválido.');
    return count + nodes.length;
  }, 0);
  if (totalNodes > 10000)
    throw new Error('La biblioteca supera 10000 posiciones de historial.');
  const items = data.positions.map(validateEntry);
  if (new Set(items.map((item) => item.id)).size !== items.length)
    throw new Error('Hay identificadores duplicados.');
  return items;
}
export const backupJson = (positions: LibraryPosition[]) =>
  JSON.stringify({ version: 1, positions }, null, 2);
export function storageMessage(error: unknown): string {
  if (error instanceof DOMException && error.name === 'QuotaExceededError')
    return 'Almacenamiento lleno. Exporta una copia JSON y libera espacio; no se guardaron los cambios.';
  if (error instanceof DOMException && error.name === 'SecurityError')
    return 'El navegador bloqueó el almacenamiento local. No se guardaron los cambios.';
  return error instanceof Error
    ? error.message
    : 'No se pudo acceder a los datos locales.';
}
export function shareUrl(fen: string, base: string): string {
  const normalized = positionFen(readFen(fen));
  const url = new URL(base);
  url.hash = new URLSearchParams({ fen: normalized }).toString();
  return url.href;
}
export function sharedFen(hash: string): string | null {
  if (!hash || hash === '#') return null;
  const params = new URLSearchParams(hash.slice(1));
  if (!params.has('fen')) return null;
  if (hash.length > 2000 || params.getAll('fen').length !== 1)
    throw new Error('Enlace de posición inválido.');
  return positionFen(readFen(params.get('fen')!));
}
export function validateDraft(value: unknown): EditorPosition {
  const data = object(value);
  const boardFen = text(data.boardFen, 100);
  if (parseBoardFen(boardFen).isErr)
    throw new Error('Borrador de tablero inválido.');
  if (!['white', 'black'].includes(String(data.turn)))
    throw new Error('Turno inválido.');
  const castling = object(data.castling);
  for (const key of ['K', 'Q', 'k', 'q'])
    if (typeof castling[key] !== 'boolean')
      throw new Error('Enroques inválidos.');
  const epSquare = text(data.epSquare, 2);
  if (!/^(?:-|[a-h][36])$/.test(epSquare))
    throw new Error('Casilla al paso inválida.');
  return {
    boardFen,
    turn: data.turn as 'white' | 'black',
    castling: {
      K: castling.K as boolean,
      Q: castling.Q as boolean,
      k: castling.k as boolean,
      q: castling.q as boolean,
    },
    epSquare,
    halfmoves: integer(data.halfmoves, 0, Number.MAX_SAFE_INTEGER),
    fullmoves: integer(data.fullmoves, 1, Number.MAX_SAFE_INTEGER),
  };
}
export function validateSession(value: unknown): WorkspaceSession {
  const data = object(value);
  if (
    data.version !== 1 ||
    !['editor', 'analysis'].includes(String(data.mode)) ||
    !['white', 'black'].includes(String(data.orientation)) ||
    typeof data.coordinates !== 'boolean'
  )
    throw new Error('Sesión local inválida.');
  const editor = validateDraft(data.editor);
  const history = restoreHistory(data.history);
  const fen =
    data.mode === 'analysis'
      ? history.nodes[history.cursor].fen
      : positionFen(editor);
  return {
    version: 1,
    mode: data.mode as 'editor' | 'analysis',
    orientation: data.orientation as 'white' | 'black',
    coordinates: data.coordinates,
    editor,
    history: storeHistory(history),
    name: text(data.name, 200),
    notes: text(data.notes, 100000),
    activeId: data.activeId === null ? null : text(data.activeId, 100),
    evaluation: validateEvaluation(data.evaluation, fen),
  };
}
