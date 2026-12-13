import type { AnalysisState } from '../analysis/analysisState';

interface MoveHistoryProps {
  state: AnalysisState;
  fen: string;
  onNavigate: (cursor: number) => void;
  onAnalyze: () => void;
  canAnalyze: boolean;
  showAnalyze: boolean;
}

export function MoveHistory({
  state,
  fen,
  onNavigate,
  onAnalyze,
  canAnalyze,
  showAnalyze,
}: MoveHistoryProps) {
  const nodes = state.nodes;
  const cursor = nodes[state.cursor]?.fen === fen ? state.cursor : -1;
  const ordered: number[] = [];
  const stack = [0];
  while (stack.length) {
    const index = stack.pop()!;
    ordered.push(index);
    stack.push(...[...nodes[index].children].reverse());
  }
  const current = nodes[cursor];
  let last = cursor < 0 ? 0 : cursor;
  while (nodes[last]?.children.length) last = nodes[last].children[0];
  return (
    <section className="move-history" aria-labelledby="history-heading">
      <h2 id="history-heading">Movimientos</h2>
      {nodes.length === 1 && <p className="muted">Sin movimientos.</p>}
      {
        <>
          <p className="imported-game-title">{state.title}</p>
          {cursor < 0 && (
            <p className="muted">
              Posición editada. Selecciona una jugada para volver a la partida
              del análisis.
            </p>
          )}
          <label className="move-selector">
            {state.origin === 'pgn' ? 'Posición PGN' : 'Posición del análisis'}
            <select
              aria-label={
                state.origin === 'pgn'
                  ? 'Posición PGN'
                  : 'Posición del análisis'
              }
              value={cursor < 0 ? '' : cursor}
              onChange={(event) => onNavigate(Number(event.target.value))}
            >
              {cursor < 0 && (
                <option value="" disabled>
                  Posición editada
                </option>
              )}
              {ordered.map((index) => (
                <option key={index} value={index}>
                  {nodes[index].variation ? 'Variante · ' : ''}
                  {nodes[index].label}
                </option>
              ))}
            </select>
          </label>
          <div
            className="history-navigation"
            role="group"
            aria-label="Navegación de partida"
          >
            <button
              type="button"
              onClick={() => onNavigate(0)}
              disabled={cursor === 0}
            >
              Inicio
            </button>
            <button
              type="button"
              onClick={() => onNavigate(current!.parent!)}
              disabled={!current || current.parent === null}
            >
              Anterior
            </button>
            <button
              type="button"
              onClick={() => onNavigate(current!.children[0])}
              disabled={!current?.children.length}
            >
              Siguiente
            </button>
            <button
              type="button"
              onClick={() => onNavigate(last)}
              disabled={cursor === last}
            >
              Final
            </button>
          </div>
          <div
            className="imported-moves"
            role="group"
            aria-label="Jugadas del análisis"
          >
            {ordered
              .filter((index) => index > 0)
              .map((index) => (
                <button
                  type="button"
                  key={index}
                  aria-pressed={cursor === index}
                  onClick={() => onNavigate(index)}
                >
                  {nodes[index].variation ? '↳ ' : ''}
                  {nodes[index].label}
                </button>
              ))}
          </div>
          {showAnalyze && (
            <button
              type="button"
              className="analyze-button"
              disabled={!canAnalyze}
              onClick={onAnalyze}
            >
              Analizar posición de la partida
            </button>
          )}
        </>
      }
    </section>
  );
}
