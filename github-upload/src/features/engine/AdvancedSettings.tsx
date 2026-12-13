import type { StockfishController } from '../../hooks/useStockfishEngine';
import type { EngineFamily, Profile } from './preferences';
const profiles: [Exclude<Profile, 'custom'>, string][] = [
  ['quick', 'RÁPIDO'],
  ['normal', 'NORMAL'],
  ['deep', 'PROFUNDO'],
  ['maximum', 'MÁXIMA POTENCIA'],
];
export function AdvancedSettings({
  controller,
}: {
  controller: StockfishController;
}) {
  const { preferences, ranges, snapshot, budget } = controller;
  return (
    <section
      className="advanced-engine"
      aria-label="Configuración avanzada de Stockfish"
    >
      <label>
        Perfil de análisis
        <select
          aria-label="Perfil de análisis"
          value={preferences.profile}
          onChange={(event) => {
            if (event.target.value !== 'custom')
              controller.applyProfile(
                event.target.value as Exclude<Profile, 'custom'>,
              );
          }}
        >
          <option value="custom">Personalizado</option>
          {profiles.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <details className="engine-resources">
        <summary>Configuración avanzada</summary>
        <label>
          Variante del motor
          <select
            aria-label="Variante del motor"
            value={preferences.variant}
            onChange={(event) =>
              controller.setVariant(event.target.value as EngineFamily)
            }
          >
            <option value="full">Full NNUE (preferida)</option>
            <option value="lite">Lite (red reducida, un hilo)</option>
          </select>
        </label>
        <p className="muted">
          Cambiar de variante libera el motor. Pulsa Iniciar para cargar la
          elegida.
        </p>
        <p className="muted">
          Procesadores lógicos detectados: {budget.cores}. Los límites UCI se
          consultan al cargar el motor.
        </p>
        <label>
          Hilos solicitados
          <input
            type="number"
            aria-label="Hilos solicitados"
            min={ranges.threads.min}
            max={ranges.threads.max}
            value={preferences.threads}
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              if (
                Number.isSafeInteger(value) &&
                value >= ranges.threads.min &&
                value <= ranges.threads.max
              )
                controller.setThreads(value);
            }}
          />
        </label>
        <label>
          Memoria Hash (MiB)
          <input
            type="number"
            aria-label="Memoria Hash (MiB)"
            min={ranges.hash.min}
            max={ranges.hash.max}
            value={preferences.hashMb}
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              if (
                Number.isSafeInteger(value) &&
                value >= ranges.hash.min &&
                value <= ranges.hash.max
              )
                controller.setHashMb(value);
            }}
          />
        </label>
        <p className="muted">
          Máxima potencia usa los hilos y Hash solicitados, dentro de los rangos
          UCI. Una variante de un hilo aplica siempre 1 hilo. El presupuesto
          Hash de este dispositivo es hasta {budget.hashMax} MiB; el motor
          necesita memoria adicional para NNUE y trabajadores. No se puede
          garantizar la memoria libre.
        </p>
        <p className="muted">
          Skill Level al máximo anunciado · UCI_LimitStrength desactivado · sin
          límite de Elo.
        </p>
        {snapshot.options.length > 0 && (
          <details>
            <summary>Rangos anunciados por UCI</summary>
            <ul>
              {snapshot.options
                .filter((option) =>
                  [
                    'Threads',
                    'Hash',
                    'MultiPV',
                    'Skill Level',
                    'UCI_LimitStrength',
                  ].includes(option.name),
                )
                .map((option) => (
                  <li key={option.name}>
                    {option.name}:{' '}
                    {option.type === 'spin'
                      ? `${option.min}–${option.max}`
                      : option.type}
                  </li>
                ))}
            </ul>
          </details>
        )}
        {Object.keys(snapshot.appliedOptions).length > 0 && (
          <p aria-label="Opciones aplicadas al motor">
            Aplicadas tras readyok:{' '}
            {Object.entries(snapshot.appliedOptions)
              .map(([key, value]) => `${key}=${value}`)
              .join(' · ')}
          </p>
        )}
      </details>
      {budget.mobile && (
        <p className="engine-notices" role="note">
          En móviles, el análisis consume batería y memoria, puede aumentar la
          temperatura y reducir el rendimiento. Usa pocos hilos y Hash moderado;
          detén el motor si el dispositivo se calienta. Infinito continúa hasta
          pulsar Detener.
        </p>
      )}
      {controller.storageError && <p role="alert">{controller.storageError}</p>}
    </section>
  );
}
