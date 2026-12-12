import { castlingSide } from 'chessops/chess';
import { INITIAL_FEN } from 'chessops/fen';
import { kingCastlesTo, makeUci, parseUci } from 'chessops/util';
import {
  chessFromFen,
  analysisPath,
  type AnalysisState,
} from '../analysis/analysisState';
import type {
  EngineInfo,
  EngineOption,
  EnginePosition,
  SearchLimit,
} from './types';

export function parseInfo(line: string): EngineInfo | null {
  if (!line.startsWith('info ') || line.startsWith('info string ')) return null;
  const tokens = line.trim().split(/\s+/);
  const info: EngineInfo = { multipv: 1 };
  for (let index = 1; index < tokens.length; index++) {
    const key = tokens[index];
    if (key === 'pv') {
      info.pv = tokens.slice(index + 1);
      break;
    }
    if (key === 'score' && ['cp', 'mate'].includes(tokens[index + 1])) {
      const value = Number(tokens[index + 2]);
      if (Number.isFinite(value))
        info.score = { type: tokens[index + 1] as 'cp' | 'mate', value };
      index += 2;
    } else if ((key === 'lowerbound' || key === 'upperbound') && info.score)
      info.score.bound = key;
    else if (
      ['depth', 'seldepth', 'nodes', 'nps', 'multipv', 'time'].includes(key)
    ) {
      const value = Number(tokens[index + 1]);
      if (Number.isFinite(value) && value >= 0) {
        info[
          key as 'depth' | 'seldepth' | 'nodes' | 'nps' | 'multipv' | 'time'
        ] = value;
        index++;
      }
    }
  }
  return info;
}

export function parseOption(line: string): EngineOption | null {
  const match =
    /^option name (.+?) type (spin|check|combo|button|string)(.*)$/.exec(line);
  if (!match) return null;
  const fields = match[3];
  return {
    name: match[1],
    type: match[2] as EngineOption['type'],
    default: / default (.*?)(?= min | max | var |$)/.exec(fields)?.[1],
    min: / min (-?\d+)/.test(fields)
      ? Number(/ min (-?\d+)/.exec(fields)![1])
      : undefined,
    max: / max (-?\d+)/.test(fields)
      ? Number(/ max (-?\d+)/.exec(fields)![1])
      : undefined,
    vars: [...fields.matchAll(/ var (.*?)(?= var |$)/g)].map((item) => item[1]),
  };
}

export function positionCommand(position: EnginePosition) {
  const chess = chessFromFen(
    position.type === 'startpos' ? INITIAL_FEN : position.fen,
  );
  const root =
    position.type === 'startpos'
      ? 'position startpos'
      : `position fen ${position.fen.trim().replace(/\s+/g, ' ')}`;
  const moves = position.moves ?? [];
  for (const uci of moves) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))
      throw new Error(`Movimiento UCI inválido: ${uci}`);
    const move = parseUci(uci);
    if (!move || !chess.isLegal(move))
      throw new Error(`El historial contiene una jugada ilegal: ${uci}`);
    chess.play(move);
  }
  return {
    command: `${root}${moves.length ? ` moves ${moves.join(' ')}` : ''}`,
    chess,
  };
}

export function goCommand(limit: SearchLimit): string {
  if (limit.type === 'infinite') return 'go infinite';
  const value = limit.type === 'depth' ? limit.depth : limit.milliseconds;
  if (
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > (limit.type === 'depth' ? 128 : 86_400_000)
  )
    throw new Error('Límite de búsqueda inválido.');
  return limit.type === 'depth' ? `go depth ${value}` : `go movetime ${value}`;
}

export function enginePositionFromAnalysis(
  state: AnalysisState,
): EnginePosition {
  const path = analysisPath(state);
  const moves = path.slice(1).map((node, offset) => {
    const move = node.uci ? parseUci(node.uci) : undefined;
    if (!move || !('from' in move))
      throw new Error('Falta una jugada del historial de análisis.');
    const parent = path[offset].chess;
    const side = castlingSide(parent, move);
    return makeUci(
      side ? { from: move.from, to: kingCastlesTo(parent.turn, side) } : move,
    );
  });
  return path[0].fen === INITIAL_FEN
    ? { type: 'startpos', moves }
    : { type: 'fen', fen: path[0].fen, moves };
}
