import type { PrincipalPlayback } from '../../hooks/usePrincipalPlayback';
import { AdvancedSettings } from './AdvancedSettings';
import type { Chess } from 'chessops/chess';
import type { StockfishController } from '../../hooks/useStockfishEngine';
import { VARIANTS } from './types';
import { scoreLabel, pvMoves } from './presentation';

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

export function EnginePanel({
  controller,
  chess,
  onExplore,
  terminalMessage,
  playback,
  onPlayBest,
  onPlayPrincipal,
}: {
  controller: StockfishController;
  chess: Chess;
  onExplore: (moves: string[]) => void;
  terminalMessage?: string;
  playback: PrincipalPlayback;
  onPlayBest: () => void;
  onPlayPrincipal: () => void;
}) {
  const { snapshot, fresh, blocked, enabled } = controller;
  const working = [
    'checking',
    'loading',
    'initializing',
    'analyzing',
    'stopping',
  ].includes(snapshot.phase);
  const lines =
    fresh && !blocked
      ? snapshot.lines.filter((line) => line.multipv <= controller.multiPv)
      : [];
  const primary = lines.find((line) => line.multipv === 1);
  const best =
    fresh && !blocked
      ? (snapshot.best?.bestmove ?? primary?.pv?.[0])
      : undefined;
  return (
    <section
      className="engine-state"
      aria-label="Análisis de Stockfish"
      data-session-id={controller.sessionId}
      data-result-session-id={fresh ? (snapshot.sessionId ?? '') : ''}
      data-result-fen={fresh ? (snapshot.fen ?? '') : ''}
    >
      <h3>
        {snapshot.variant
          ? VARIANTS[snapshot.variant].label
          : controller.preferences.variant === 'lite'
            ? 'Stockfish 19 Lite · sin cargar'
            : 'Stockfish 19 · Full NNUE'}
      </h3>
      <p aria-live="polite" aria-label="Estado del motor">
        {phases[snapshot.phase]}
      </p>
      {controller.backgroundPaused && (
        <p role="status">
          Análisis pausado en segundo plano; se reanudará al volver.
        </p>
      )}
      {snapshot.phase === 'initializing' && (
        <div
          className="engine-download"
          role="group"
          aria-label="Descarga del motor"
        >
          <progress
            aria-label="Progreso de descarga WASM"
            max={1}
            value={snapshot.download?.percent ?? undefined}
          />
          <span>
            {snapshot.download
              ? `${(snapshot.download.loaded / 1048576).toFixed(1)} MiB${snapshot.download.total ? ` / ${(snapshot.download.total / 1048576).toFixed(1)} MiB` : ''} recibidos`
              : 'Descargando o compilando WASM; esperando datos de progreso.'}
          </span>
          {snapshot.download?.percent === 1 && (
            <span>Descarga completa; compilando e inicializando NNUE.</span>
          )}
        </div>
      )}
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
          onClick={() => {
            playback.stop();
            controller.stop();
          }}
        >
          Detener motor
        </button>
        <button
          type="button"
          disabled={snapshot.phase === 'idle'}
          onClick={() => {
            playback.stop();
            controller.release();
          }}
        >
          Liberar motor
        </button>
      </div>
      <label className="automatic-toggle">
        <input
          type="checkbox"
          checked={controller.preferences.autoAnalysis}
          onChange={(event) => {
            playback.stop();
            controller.setAutomatic(event.target.checked);
          }}
        />{' '}
        Análisis automático
      </label>
      <p className="muted">
        Al iniciar, sigue movimientos e historial si está activado. Detener
        pausa el análisis hasta volver a iniciar.
      </p>
      <div className="engine-actions">
        <button
          type="button"
          disabled={!best || blocked || playback.active}
          onClick={onPlayBest}
        >
          Jugar mejor movimiento
        </button>
        <button
          type="button"
          disabled={!primary?.pv?.length || blocked || playback.active}
          onClick={onPlayPrincipal}
        >
          Reproducir variante principal
        </button>
        {playback.active && (
          <button type="button" onClick={playback.stop}>
            Detener reproducción ({playback.progress})
          </button>
        )}
      </div>
      <AdvancedSettings controller={controller} />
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
                    ? { type: 'depth', depth: controller.preferences.depth }
                    : {
                        type: 'movetime',
                        milliseconds: controller.preferences.timeMs,
                      },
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
                if (
                  Number.isSafeInteger(value) &&
                  value > 0 &&
                  value <=
                    (controller.limit.type === 'depth' ? 128 : 86_400_000)
                )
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
          <select
            aria-label="Líneas del motor"
            value={controller.multiPv}
            onChange={(event) =>
              controller.setMultiPv(Number(event.target.value))
            }
          >
            {[1, 2, 3, 5]
              .filter(
                (value) =>
                  value >= controller.ranges.multiPv.min &&
                  value <= controller.ranges.multiPv.max,
              )
              .map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
          </select>
        </label>
      </div>
      {blocked && (
        <p className="muted">
          {terminalMessage ??
            'Hay una coronación pendiente. Elige una pieza para analizar.'}
        </p>
      )}
      {enabled && !fresh && !blocked && (
        <p className="muted">
          Preparando el análisis de la posición seleccionada…
        </p>
      )}
      {primary && (
        <dl className="engine-stats" aria-label="Estadísticas del motor">
          {Object.entries({
            Evaluación: scoreLabel(primary.score, chess.turn),
            Profundidad: primary.depth ?? '—',
            Selectiva: primary.seldepth ?? '—',
            'Posiciones/s': primary.nps?.toLocaleString('es') ?? '—',
            Nodos: primary.nodes?.toLocaleString('es') ?? '—',
            Tiempo:
              primary.time === undefined
                ? '—'
                : `${(primary.time / 1000).toFixed(2)} s`,
          }).map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {best && (
        <p className="engine-best">
          Mejor jugada: {pvMoves(chess, [best])[0]?.label}
          {snapshot.best?.ponder
            ? ` · Respuesta prevista: ${pvMoves(chess, [
                best,
                snapshot.best.ponder,
              ])
                .map((move) => move.label)
                .join(' ')}`
            : ''}
        </p>
      )}
      {lines.length > 0 && (
        <div
          className="engine-lines"
          role="group"
          aria-label="Resultados reales del motor"
        >
          <p className="muted">
            Evaluación desde blancas · M indica mate forzado.
          </p>
          {lines.map((info) => (
            <div className="engine-line" key={info.multipv}>
              <strong>
                {info.multipv}. {scoreLabel(info.score, chess.turn)} ·{' '}
                {pvMoves(chess, info.pv ?? [])[0]?.san}
              </strong>
              <span>
                Prof. {info.depth ?? '—'} / selectiva {info.seldepth ?? '—'}
              </span>
              <div className="pv-moves">
                {pvMoves(chess, info.pv ?? []).map((move, index) => (
                  <button
                    type="button"
                    key={index}
                    aria-label={`Explorar variante ${info.multipv}, jugada ${index + 1}: ${move.label}`}
                    onClick={() => onExplore(move.moves)}
                  >
                    {move.label}
                  </button>
                ))}
              </div>
              <small>
                {info.nodes?.toLocaleString('es') ?? '—'} nodos ·{' '}
                {info.nps?.toLocaleString('es') ?? '—'} nps · {info.time ?? '—'}{' '}
                ms
              </small>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
