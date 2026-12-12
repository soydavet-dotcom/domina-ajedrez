import { makeSanAndPlay } from 'chessops/san';
import { parseUci } from 'chessops/util';
import type { Chess } from 'chessops/chess';
import type { StockfishController } from '../../hooks/useStockfishEngine';
import { VARIANTS, type EngineScore } from './types';

const phases = {
  idle: 'Motor sin cargar',
  checking: 'Comprobando compatibilidad',
  loading: 'Comprobando archivos y cargando el motor',
  initializing: 'Descargando e inicializando Stockfish',
  ready: 'Motor preparado',
  analyzing: 'Analizando',
  stopping: 'Deteniendo búsqueda',
  error: 'Error del motor',
  disposed: 'Motor liberado',
};

export function scoreLabel(
  score: EngineScore | undefined,
  turn: 'white' | 'black',
) {
  if (!score) return 'Sin evaluación';
  const value = score.value * (turn === 'white' ? 1 : -1);
  const bound = score.bound
    ? (score.bound === 'lowerbound') === (turn === 'white')
      ? '≥ '
      : '≤ '
    : '';
  return `${bound}${score.type === 'mate' ? `M${value > 0 ? '+' : ''}${value}` : `${value > 0 ? '+' : ''}${(value / 100).toFixed(2)}`}`;
}

function sanLine(chess: Chess, pv: string[]): string {
  const pos = chess.clone();
  const result: string[] = [];
  for (const uci of pv) {
    const move = parseUci(uci);
    if (!move || !pos.isLegal(move)) break;
    const prefix =
      pos.turn === 'white'
        ? `${pos.fullmoves}. `
        : result.length === 0
          ? `${pos.fullmoves}... `
          : '';
    result.push(prefix + makeSanAndPlay(pos, move));
  }
  return result.join(' ');
}

export function EnginePanel({
  controller,
  chess,
}: {
  controller: StockfishController;
  chess: Chess;
}) {
  const { snapshot, fresh, blocked, enabled } = controller;
  const working = [
    'checking',
    'loading',
    'initializing',
    'analyzing',
    'stopping',
  ].includes(snapshot.phase);
  const lines = fresh ? snapshot.lines : [];
  return (
    <section className="engine-state" aria-label="Análisis de Stockfish">
      <h3>
        {snapshot.variant
          ? VARIANTS[snapshot.variant].label
          : 'Stockfish 19 · Full NNUE'}
      </h3>
      <p aria-live="polite" aria-label="Estado del motor">
        {phases[snapshot.phase]}
      </p>
      {snapshot.name && (
        <p className="muted">
          {snapshot.name} · {snapshot.threads}{' '}
          {snapshot.threads === 1 ? 'hilo' : 'hilos'}
        </p>
      )}
      {snapshot.notices.length > 0 && (
        <ul className="engine-notices">
          {snapshot.notices.map((notice, index) => (
            <li key={index}>{notice}</li>
          ))}
        </ul>
      )}
      {(controller.error || snapshot.error) && (
        <p className="analysis-error" role="alert">
          {controller.error ?? snapshot.error}
        </p>
      )}
      <div className="engine-controls">
        <button type="button" disabled={blocked} onClick={controller.start}>
          {enabled && working
            ? 'Reiniciar búsqueda'
            : 'Iniciar análisis del motor'}
        </button>
        <button
          type="button"
          disabled={!working && !enabled}
          onClick={controller.stop}
        >
          Detener motor
        </button>
        <button
          type="button"
          disabled={snapshot.phase === 'idle'}
          onClick={controller.release}
        >
          Liberar motor
        </button>
      </div>
      <div className="engine-settings">
        <label>
          Límite del motor
          <select
            aria-label="Límite del motor"
            value={controller.limit.type}
            onChange={(event) =>
              controller.setLimit(
                event.target.value === 'infinite'
                  ? { type: 'infinite' }
                  : event.target.value === 'depth'
                    ? { type: 'depth', depth: 18 }
                    : { type: 'movetime', milliseconds: 3000 },
              )
            }
          >
            <option value="depth">Profundidad</option>
            <option value="movetime">Tiempo</option>
            <option value="infinite">Infinito</option>
          </select>
        </label>
        {controller.limit.type !== 'infinite' && (
          <label>
            {controller.limit.type === 'depth'
              ? 'Profundidad objetivo'
              : 'Tiempo por búsqueda (ms)'}
            <input
              type="number"
              min={1}
              max={controller.limit.type === 'depth' ? 128 : 86_400_000}
              aria-label={
                controller.limit.type === 'depth'
                  ? 'Profundidad objetivo'
                  : 'Tiempo por búsqueda (ms)'
              }
              value={
                controller.limit.type === 'depth'
                  ? controller.limit.depth
                  : controller.limit.milliseconds
              }
              onChange={(event) => {
                const value = event.target.valueAsNumber;
                if (Number.isSafeInteger(value) && value > 0)
                  controller.setLimit(
                    controller.limit.type === 'depth'
                      ? { type: 'depth', depth: value }
                      : { type: 'movetime', milliseconds: value },
                  );
              }}
            />
          </label>
        )}
        <label>
          Líneas del motor
          <input
            type="number"
            aria-label="Líneas del motor"
            min={1}
            max={10}
            value={controller.multiPv}
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              if (Number.isInteger(value) && value >= 1 && value <= 10)
                controller.setMultiPv(value);
            }}
          />
        </label>
      </div>
      <details className="engine-resources">
        <summary>Hilos y memoria</summary>
        <label>
          Hilos solicitados
          <input
            type="number"
            min={1}
            max={navigator.hardwareConcurrency || 16}
            value={controller.threads}
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              if (
                Number.isInteger(value) &&
                value >= 1 &&
                value <= (navigator.hardwareConcurrency || 16)
              )
                controller.setThreads(value);
            }}
          />
        </label>
        <label>
          Memoria Hash (MiB)
          <input
            type="number"
            min={16}
            max={1024}
            value={controller.hashMb}
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              if (Number.isInteger(value) && value >= 16 && value <= 1024)
                controller.setHashMb(value);
            }}
          />
        </label>
        <p className="muted">
          La variante de un hilo utiliza siempre un hilo. Full conserva su red
          NNUE completa.
        </p>
      </details>
      {blocked && (
        <p className="muted">
          La posición terminó o tiene una coronación pendiente. Navega a otra
          posición para analizar.
        </p>
      )}
      {enabled && !fresh && !blocked && (
        <p className="muted">
          Preparando el análisis de la posición seleccionada…
        </p>
      )}
      {lines.length > 0 && (
        <div className="engine-lines" aria-label="Resultados reales del motor">
          <p className="muted">Evaluación desde blancas · M indica mate.</p>
          {lines.map((info) => (
            <div className="engine-line" key={info.multipv}>
              <strong>
                {info.multipv}. {scoreLabel(info.score, chess.turn)}
              </strong>
              <span>
                Prof. {info.depth ?? '—'} / selectiva {info.seldepth ?? '—'}
              </span>
              {info.pv?.length ? <p>{sanLine(chess, info.pv)}</p> : null}
              <small>
                {info.nodes?.toLocaleString() ?? '—'} nodos ·{' '}
                {info.nps?.toLocaleString() ?? '—'} nps · {info.time ?? '—'} ms
              </small>
            </div>
          ))}
        </div>
      )}
      {fresh && snapshot.best?.bestmove && (
        <p className="engine-best">
          Mejor jugada: {sanLine(chess, [snapshot.best.bestmove])}
          {snapshot.best.ponder
            ? ` · Respuesta prevista: ${sanLine(chess, [snapshot.best.bestmove, snapshot.best.ponder])}`
            : ''}
        </p>
      )}
    </section>
  );
}
