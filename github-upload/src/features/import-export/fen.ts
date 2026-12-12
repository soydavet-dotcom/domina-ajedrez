import { makeBoardFen, parseBoardFen } from 'chessops/fen';
import {
  CASTLING_KEYS,
  validatePosition,
  type EditorPosition,
} from '../editor/position';
import type { ImportedNode } from './types';

// Chessops accepts abbreviated FEN and normalizes some fields. Imports require
// all six standard-chess fields, and validate the original metadata first.
export function readFen(text: string): EditorPosition {
  const parts = text.trim().split(/\s+/);
  if (parts.length !== 6)
    throw new Error('La FEN debe contener exactamente seis campos.');
  const [boardFen, turn, rights, ep, halfmoves, fullmoves] = parts;
  if (!/^[prnbqkPRNBQK1-8/]+$/.test(boardFen))
    throw new Error(
      'La FEN contiene piezas o símbolos no admitidos en ajedrez estándar.',
    );
  if (!/^[wb]$/.test(turn)) throw new Error('El turno FEN debe ser w o b.');
  if (!/^(?:-|K?Q?k?q?)$/.test(rights))
    throw new Error(
      'Enroques FEN inválidos: usa KQkq, un subconjunto en ese orden, o -.',
    );
  if (!/^(?:-|[a-h][36])$/.test(ep))
    throw new Error(
      'La casilla al paso debe ser - o una casilla de la fila 3 o 6.',
    );
  if (
    !/^\d+$/.test(halfmoves) ||
    !/^\d+$/.test(fullmoves) ||
    Number(fullmoves) < 1
  ) {
    throw new Error(
      'Los contadores FEN deben ser enteros: medias jugadas ≥ 0 y jugada completa ≥ 1.',
    );
  }
  const board = parseBoardFen(boardFen);
  if (board.isErr)
    throw new Error('El tablero FEN debe tener ocho filas de ocho casillas.');
  const position: EditorPosition = {
    boardFen: makeBoardFen(board.unwrap()),
    turn: turn === 'w' ? 'white' : 'black',
    castling: Object.fromEntries(
      CASTLING_KEYS.map((key) => [key, rights.includes(key)]),
    ) as EditorPosition['castling'],
    epSquare: ep,
    halfmoves: Number(halfmoves),
    fullmoves: Number(fullmoves),
  };
  const errors = validatePosition(position);
  if (errors.length) throw new Error(errors.join(' '));
  return position;
}

export function singleNode(
  position: EditorPosition,
  fen: string,
  label = 'Posición inicial',
): ImportedNode {
  return { position, fen, label, parent: null, children: [], variation: 0 };
}
