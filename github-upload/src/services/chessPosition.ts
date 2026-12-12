import type { Position } from 'chessops/chess';
import { makeBoardFen, makeCastlingFen } from 'chessops/fen';
import { makeSquare } from 'chessops/util';
import {
  CASTLING_KEYS,
  positionFen,
  type EditorPosition,
} from '../features/editor/position';

// Position.toSetup and makeFen intentionally clamp counters/normalize EP.
// Preserve the complete FEN metadata of the live Chessops position instead.
export function editorPositionFromChess(chess: Position): EditorPosition {
  const rights = makeCastlingFen(chess.board, chess.castles.castlingRights);
  return {
    boardFen: makeBoardFen(chess.board),
    turn: chess.turn,
    castling: Object.fromEntries(
      CASTLING_KEYS.map((key) => [key, rights.includes(key)]),
    ) as EditorPosition['castling'],
    epSquare: chess.epSquare === undefined ? '-' : makeSquare(chess.epSquare),
    halfmoves: chess.halfmoves,
    fullmoves: chess.fullmoves,
  };
}

export const chessFen = (chess: Position) =>
  positionFen(editorPositionFromChess(chess));
