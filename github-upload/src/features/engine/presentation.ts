import type { Chess } from 'chessops/chess';
import { castlingSide } from 'chessops/chess';
import { makeSanAndPlay } from 'chessops/san';
import { kingCastlesTo, makeSquare, parseUci } from 'chessops/util';
import type { EngineScore } from './types';

export function whiteScore(
  score: EngineScore,
  turn: 'white' | 'black',
): EngineScore {
  return {
    ...score,
    value: score.value * (turn === 'white' ? 1 : -1),
    bound:
      turn === 'black' && score.bound
        ? score.bound === 'lowerbound'
          ? 'upperbound'
          : 'lowerbound'
        : score.bound,
  };
}
export function scoreLabel(
  score: EngineScore | undefined,
  turn: 'white' | 'black',
) {
  if (!score) return 'Sin evaluación';
  const white = whiteScore(score, turn);
  const bound =
    white.bound === 'lowerbound'
      ? '≥ '
      : white.bound === 'upperbound'
        ? '≤ '
        : '';
  return (
    bound +
    (white.type === 'mate'
      ? `M${white.value > 0 ? '+' : ''}${white.value}`
      : `${white.value > 0 ? '+' : ''}${(white.value / 100).toFixed(2)}`)
  );
}
export function whiteShare(
  score: EngineScore | undefined,
  turn: 'white' | 'black',
) {
  if (!score) return 50;
  const value = whiteScore(score, turn);
  if (value.type === 'mate') return value.value > 0 ? 100 : 0;
  return 50 + 50 * Math.tanh(value.value / 600);
}
export function pvMoves(chess: Chess, pv: string[]) {
  const pos = chess.clone();
  const result: { san: string; label: string; moves: string[] }[] = [];
  for (const uci of pv) {
    const move = parseUci(uci);
    if (!move || !pos.isLegal(move)) break;
    const prefix =
      pos.turn === 'white'
        ? `${pos.fullmoves}. `
        : result.length === 0
          ? `${pos.fullmoves}... `
          : '';
    const san = makeSanAndPlay(pos, move);
    result.push({
      san,
      label: prefix + san,
      moves: pv.slice(0, result.length + 1),
    });
  }
  return result;
}
export function bestArrow(chess: Chess, uci?: string | null) {
  const move = uci ? parseUci(uci) : undefined;
  if (!move || !('from' in move) || !chess.isLegal(move)) return [];
  const side = castlingSide(chess, move);
  return [
    {
      orig: makeSquare(move.from),
      dest: makeSquare(side ? kingCastlesTo(chess.turn, side) : move.to),
      brush: 'green',
    },
  ];
}
