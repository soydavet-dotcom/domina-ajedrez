import type { Piece } from 'chessops/types';
import {
  emptyPosition,
  initialPosition,
  placePiece,
  positionFen,
  validatePosition,
  type CastlingKey,
  type EditorPosition,
} from './position';

export interface EditorHistory {
  past: EditorPosition[];
  present: EditorPosition;
  future: EditorPosition[];
}

export type EditorAction =
  | { type: 'board'; boardFen: string }
  | { type: 'load'; position: EditorPosition }
  | { type: 'place'; key: string; piece: Piece | null }
  | {
      type: 'metadata';
      patch: Partial<Omit<EditorPosition, 'boardFen' | 'castling'>>;
    }
  | { type: 'castling'; key: CastlingKey; enabled: boolean }
  | { type: 'clear' | 'reset' | 'undo' | 'redo' };

export function createEditorHistory(): EditorHistory {
  return { past: [], present: initialPosition(), future: [] };
}

export function editorReducer(
  state: EditorHistory,
  action: EditorAction,
): EditorHistory {
  if (action.type === 'undo') {
    const previous = state.past.at(-1);
    return previous
      ? {
          past: state.past.slice(0, -1),
          present: previous,
          future: [state.present, ...state.future],
        }
      : state;
  }
  if (action.type === 'redo') {
    const next = state.future[0];
    return next
      ? {
          past: [...state.past, state.present],
          present: next,
          future: state.future.slice(1),
        }
      : state;
  }
  let next = state.present;
  switch (action.type) {
    case 'load':
      if (validatePosition(action.position).length) return state;
      next = { ...action.position, castling: { ...action.position.castling } };
      break;
    case 'board':
      next = { ...state.present, boardFen: action.boardFen };
      break;
    case 'place':
      next = placePiece(state.present, action.key, action.piece);
      break;
    case 'metadata':
      next = { ...state.present, ...action.patch };
      break;
    case 'castling':
      next = {
        ...state.present,
        castling: { ...state.present.castling, [action.key]: action.enabled },
      };
      break;
    case 'clear':
      next = emptyPosition();
      break;
    case 'reset':
      next = initialPosition();
      break;
  }
  if (positionFen(next) === positionFen(state.present)) return state;
  return { past: [...state.past, state.present], present: next, future: [] };
}
