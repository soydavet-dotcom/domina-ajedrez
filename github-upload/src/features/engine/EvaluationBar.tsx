import type { EngineScore } from './types';
import { scoreLabel, whiteShare } from './presentation';

export function EvaluationBar({
  score,
  turn,
  orientation,
  result,
  winner,
}: {
  score?: EngineScore;
  turn: 'white' | 'black';
  orientation: 'white' | 'black';
  result?: string;
  winner?: 'white' | 'black' | 'draw';
}) {
  const share = winner
    ? winner === 'draw'
      ? 50
      : winner === 'white'
        ? 100
        : 0
    : whiteShare(score, turn);
  const label = result ?? scoreLabel(score, turn);
  return (
    <div
      role="img"
      className={`evaluation-space evaluation-bar ${orientation}`}
      aria-label={`Evaluación desde blancas: ${label}`}
      title={label}
    >
      <div className="evaluation-white" style={{ height: `${share}%` }} />
      <span>
        {winner
          ? winner === 'draw'
            ? '½'
            : winner === 'white'
              ? '1–0'
              : '0–1'
          : score
            ? scoreLabel(score, turn)
            : '—'}
      </span>
    </div>
  );
}
