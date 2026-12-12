import { describe, expect, it } from 'vitest';
import {
  createEditorHistory,
  editorReducer,
} from '../features/editor/editorReducer';
import { initialPosition } from '../features/editor/position';

describe('historial de modificaciones del editor', () => {
  it('deshace y rehace piezas, turno, enroques, al paso y contadores', () => {
    const original = createEditorHistory();
    let edited = editorReducer(original, {
      type: 'place',
      key: 'a2',
      piece: null,
    });
    edited = editorReducer(edited, {
      type: 'castling',
      key: 'Q',
      enabled: false,
    });
    edited = editorReducer(edited, {
      type: 'metadata',
      patch: { turn: 'black', epSquare: 'e3', halfmoves: 2, fullmoves: 8 },
    });
    let history = edited;
    for (let index = 0; index < 3; index++)
      history = editorReducer(history, { type: 'undo' });
    expect(history.present).toEqual(original.present);
    expect(original.present.castling.Q).toBe(true);
    for (let index = 0; index < 3; index++)
      history = editorReducer(history, { type: 'redo' });
    expect(history.present).toEqual(edited.present);
  });

  it('una nueva modificación descarta el futuro y un no-op lo conserva', () => {
    let history = editorReducer(createEditorHistory(), { type: 'clear' });
    history = editorReducer(history, { type: 'undo' });
    const noOp = editorReducer(history, {
      type: 'metadata',
      patch: { turn: 'white' },
    });
    expect(noOp).toBe(history);
    history = editorReducer(history, {
      type: 'metadata',
      patch: { turn: 'black' },
    });
    expect(history.future).toEqual([]);
  });

  it('vaciar y restaurar son operaciones deshacibles con metadatos completos', () => {
    const original = createEditorHistory();
    const empty = editorReducer(original, { type: 'clear' });
    expect(empty.present.castling).toEqual({
      K: false,
      Q: false,
      k: false,
      q: false,
    });
    expect(editorReducer(empty, { type: 'undo' }).present).toEqual(
      original.present,
    );
    const reset = editorReducer(empty, { type: 'reset' });
    expect(reset.present).toEqual(initialPosition());
    expect(editorReducer(reset, { type: 'undo' }).present).toEqual(
      empty.present,
    );
  });
});
