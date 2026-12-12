import type { Dispatch } from 'react';
import type { Piece } from 'chessops/types';
import type { EditorAction, EditorHistory } from './editorReducer';
import { CASTLING_KEYS, type EditorTool } from './position';
import { PiecePalette } from './PiecePalette';

interface EditorPanelProps {
  history: EditorHistory;
  dispatch: Dispatch<EditorAction>;
  tool: EditorTool;
  onToolChange: (tool: EditorTool) => void;
  onDrag: (piece: Piece, event: MouseEvent | TouchEvent) => void;
  errors: string[];
  onAnalyze: () => void;
}

const castlingLabels = {
  K: 'Enroque corto de blancas',
  Q: 'Enroque largo de blancas',
  k: 'Enroque corto de negras',
  q: 'Enroque largo de negras',
};
const epSquares = [3, 6].flatMap((rank) =>
  [...'abcdefgh'].map((file) => `${file}${rank}`),
);

export function EditorPanel({
  history,
  dispatch,
  tool,
  onToolChange,
  onDrag,
  errors,
  onAnalyze,
}: EditorPanelProps) {
  const position = history.present;
  return (
    <section className="editor-panel" aria-labelledby="editor-heading">
      <h2 id="editor-heading">Editor de posición</h2>
      <PiecePalette tool={tool} onSelect={onToolChange} onDrag={onDrag} />
      <div
        className="editor-actions"
        role="group"
        aria-label="Herramientas de edición"
      >
        <button
          type="button"
          aria-pressed={tool === 'move'}
          onClick={() => onToolChange('move')}
        >
          Mover piezas
        </button>
        <button
          type="button"
          aria-pressed={tool === 'erase'}
          onClick={() => onToolChange('erase')}
        >
          Borrar piezas
        </button>
        <button
          type="button"
          disabled={history.past.length === 0}
          onClick={() => dispatch({ type: 'undo' })}
        >
          Deshacer
        </button>
        <button
          type="button"
          disabled={history.future.length === 0}
          onClick={() => dispatch({ type: 'redo' })}
        >
          Rehacer
        </button>
        <button type="button" onClick={() => dispatch({ type: 'clear' })}>
          Vaciar tablero
        </button>
        <button type="button" onClick={() => dispatch({ type: 'reset' })}>
          Posición inicial
        </button>
      </div>
      <p className="editor-help">
        Arrastra una pieza o selecciónala y toca una casilla. Para mover piezas
        existentes, elige «Mover piezas». Borra con la herramienta, clic derecho
        o arrastrando fuera.
      </p>
      <label className="editor-field">
        Turno
        <select
          aria-label="Turno"
          value={position.turn}
          onChange={(event) =>
            dispatch({
              type: 'metadata',
              patch: {
                turn: event.target.value === 'white' ? 'white' : 'black',
              },
            })
          }
        >
          <option value="white">Blancas</option>
          <option value="black">Negras</option>
        </select>
      </label>
      <fieldset className="castling-fields">
        <legend>Derechos de enroque</legend>
        {CASTLING_KEYS.map((key) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={position.castling[key]}
              onChange={(event) =>
                dispatch({
                  type: 'castling',
                  key,
                  enabled: event.target.checked,
                })
              }
            />
            {castlingLabels[key]}
          </label>
        ))}
      </fieldset>
      <label className="editor-field">
        Casilla de captura al paso
        <select
          aria-label="Casilla de captura al paso"
          value={position.epSquare}
          onChange={(event) =>
            dispatch({
              type: 'metadata',
              patch: { epSquare: event.target.value },
            })
          }
        >
          <option value="-">Ninguna</option>
          {epSquares.map((square) => (
            <option key={square} value={square}>
              {square}
            </option>
          ))}
        </select>
      </label>
      <div className="counter-fields">
        <label>
          Medias jugadas
          <input
            type="number"
            min={0}
            step={1}
            value={position.halfmoves}
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              if (Number.isSafeInteger(value) && value >= 0)
                dispatch({ type: 'metadata', patch: { halfmoves: value } });
            }}
          />
        </label>
        <label>
          Jugada completa
          <input
            type="number"
            min={1}
            step={1}
            value={position.fullmoves}
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              if (Number.isSafeInteger(value) && value >= 1)
                dispatch({ type: 'metadata', patch: { fullmoves: value } });
            }}
          />
        </label>
      </div>
      <div
        className="position-validation"
        aria-live="polite"
        aria-atomic="true"
      >
        {errors.length > 0 ? (
          <>
            <p>Revisa la posición antes de analizar:</p>
            <ul>
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </>
        ) : (
          <p className="valid-position">Posición válida para analizar.</p>
        )}
      </div>
      <button
        type="button"
        className="analyze-button"
        disabled={errors.length > 0}
        onClick={onAnalyze}
      >
        Analizar posición
      </button>
    </section>
  );
}
