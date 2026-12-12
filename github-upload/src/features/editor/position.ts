import { Chess, IllegalSetup } from 'chessops/chess';
import {
  INITIAL_BOARD_FEN,
  EMPTY_BOARD_FEN,
  makeBoardFen,
  parseBoardFen,
  parseFen,
} from 'chessops/fen';
import type { Color, Piece } from 'chessops/types';
import { parseSquare } from 'chessops/util';

export const CASTLING_KEYS = ['K', 'Q', 'k', 'q'] as const;
export type CastlingKey = (typeof CASTLING_KEYS)[number];

export interface EditorPosition {
  boardFen: string;
  turn: Color;
  castling: Record<CastlingKey, boolean>;
  epSquare: string;
  halfmoves: number;
  fullmoves: number;
}

export type EditorTool = 'move' | 'erase' | Piece;

export function initialPosition(): EditorPosition {
  return {
    boardFen: INITIAL_BOARD_FEN,
    turn: 'white',
    castling: { K: true, Q: true, k: true, q: true },
    epSquare: '-',
    halfmoves: 0,
    fullmoves: 1,
  };
}

export function emptyPosition(): EditorPosition {
  return {
    ...initialPosition(),
    boardFen: EMPTY_BOARD_FEN,
    castling: { K: false, Q: false, k: false, q: false },
  };
}

// Keep the requested rights and EP field, even while the board is incomplete.
// makeFen(Chess.toSetup()) may normalize them and lose the user's draft.
export function positionFen(position: EditorPosition): string {
  const rights =
    CASTLING_KEYS.filter((key) => position.castling[key]).join('') || '-';
  return `${position.boardFen} ${position.turn === 'white' ? 'w' : 'b'} ${rights} ${position.epSquare} ${position.halfmoves} ${position.fullmoves}`;
}

export function placePiece(
  position: EditorPosition,
  key: string,
  piece: Piece | null,
): EditorPosition {
  const square = parseSquare(key);
  if (square === undefined) return position;
  const board = parseBoardFen(position.boardFen).unwrap();
  if (piece) board.set(square, { ...piece });
  else board.take(square);
  return { ...position, boardFen: makeBoardFen(board) };
}

export function validatePosition(position: EditorPosition): string[] {
  const errors: string[] = [];
  const parsedBoard = parseBoardFen(position.boardFen);
  if (parsedBoard.isErr)
    return ['La distribución de piezas no es una FEN válida.'];
  const board = parsedBoard.unwrap();

  for (const color of ['white', 'black'] as const) {
    const count = board.pieces(color, 'king').size();
    const label = color === 'white' ? 'blanco' : 'negro';
    if (count === 0) errors.push(`Falta el rey ${label}.`);
    if (count > 1) errors.push(`Hay más de un rey ${label}.`);
  }
  if ([...board.pawn].some((square) => square < 8 || square >= 56)) {
    errors.push(
      'Hay peones en posiciones inválidas: no pueden estar en la primera ni en la octava fila.',
    );
  }

  const castles = [
    {
      key: 'K',
      king: 'e1',
      rook: 'h1',
      color: 'white',
      label: 'corto de blancas',
    },
    {
      key: 'Q',
      king: 'e1',
      rook: 'a1',
      color: 'white',
      label: 'largo de blancas',
    },
    {
      key: 'k',
      king: 'e8',
      rook: 'h8',
      color: 'black',
      label: 'corto de negras',
    },
    {
      key: 'q',
      king: 'e8',
      rook: 'a8',
      color: 'black',
      label: 'largo de negras',
    },
  ] as const;
  for (const castle of castles) {
    if (!position.castling[castle.key]) continue;
    const king = board.get(parseSquare(castle.king));
    const rook = board.get(parseSquare(castle.rook));
    if (
      king?.color !== castle.color ||
      king.role !== 'king' ||
      rook?.color !== castle.color ||
      rook.role !== 'rook'
    ) {
      errors.push(
        `El derecho de enroque ${castle.label} es inconsistente: requiere rey en ${castle.king} y torre en ${castle.rook}.`,
      );
    }
  }

  if (!Number.isSafeInteger(position.halfmoves) || position.halfmoves < 0) {
    errors.push(
      'El contador de medias jugadas debe ser un entero mayor o igual a cero.',
    );
  }
  if (!Number.isSafeInteger(position.fullmoves) || position.fullmoves < 1) {
    errors.push(
      'El número de jugada completa debe ser un entero mayor o igual a uno.',
    );
  }

  if (position.epSquare !== '-') {
    const square = parseSquare(position.epSquare);
    const rank = position.turn === 'white' ? '6' : '3';
    const forward = position.turn === 'white' ? 8 : -8;
    const pawn = square === undefined ? undefined : board.get(square - forward);
    if (
      square === undefined ||
      position.epSquare[1] !== rank ||
      board.has(square) ||
      board.has(square + forward) ||
      pawn?.role !== 'pawn' ||
      pawn.color === position.turn
    ) {
      errors.push(
        'La casilla de captura al paso es inconsistente con el turno y el último avance doble de un peón.',
      );
    }
    if (position.halfmoves !== 0) {
      errors.push(
        'Una captura al paso disponible requiere un contador de medias jugadas igual a cero.',
      );
    }
  }

  // Rules, attacks and opposite-side check are delegated to Chessops.
  // Chessops' FEN reader limits counters to four digits. Counters were checked
  // above; use neutral counters only for its board/rules validation.
  const parsed = parseFen(
    positionFen({ ...position, halfmoves: 0, fullmoves: 1 }),
  );
  if (parsed.isErr) {
    if (errors.length === 0)
      errors.push('Los campos FEN de la posición no son válidos.');
    return errors;
  }
  const legal = Chess.fromSetup(parsed.unwrap());
  if (legal.isErr) {
    const code = legal.error.message;
    if (code === IllegalSetup.OppositeCheck) {
      errors.push(
        'El estado de jaque es incompatible con el turno: el rey del bando que no juega está en jaque.',
      );
    } else if (errors.length === 0) {
      errors.push(
        'Chessops no considera válida esta posición de ajedrez estándar.',
      );
    }
  }
  return errors;
}
