import { useMemo, useState } from 'react';
import {
  analysisStatus,
  announcedClaims,
  type AnalysisState,
} from './analysisState';

export function PositionStatus({
  state,
  onClaim,
}: {
  state: AnalysisState;
  onClaim: (uci?: string) => void;
}) {
  const status = analysisStatus(state);
  const choices = useMemo(() => announcedClaims(state), [state]);
  const [selected, setSelected] = useState('');
  const chosen =
    choices.find((choice) => choice.uci === selected)?.uci ??
    choices[0]?.uci ??
    '';
  return (
    <section className="analysis-status" aria-label="Estado de la posición">
      <p role="status" className={status.check ? 'check-message' : ''}>
        {status.message}
      </p>
      <p className="muted">
        Repeticiones observadas en esta rama: {status.repetitions}.
      </p>
      <p className="muted">
        {state.origin === 'pgn'
          ? 'Se conserva el historial desde el inicio del PGN.'
          : 'Se cuenta desde el inicio de este análisis; no se conocen posiciones anteriores a la FEN.'}
      </p>
      {status.claims.length > 0 && (
        <button type="button" onClick={() => onClaim()}>
          Reclamar tablas
        </button>
      )}
      {choices.length > 0 && (
        <details className="announced-claim">
          <summary>Tablas con una jugada anunciada</summary>
          <label>
            Jugada para reclamar
            <select
              aria-label="Jugada para reclamar"
              value={chosen}
              onChange={(event) => setSelected(event.target.value)}
            >
              {choices.map((choice) => (
                <option value={choice.uci} key={choice.uci}>
                  {choice.san} ·{' '}
                  {choice.reason === 'threefold'
                    ? 'Triple repetición'
                    : '50 jugadas'}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => onClaim(chosen)}>
            Reclamar con esta jugada
          </button>
        </details>
      )}
      {state.error && (
        <p className="analysis-error" role="alert">
          {state.error}
        </p>
      )}
    </section>
  );
}
