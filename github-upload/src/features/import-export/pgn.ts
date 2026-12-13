import { type Position } from 'chessops/chess';
import { INITIAL_FEN } from 'chessops/fen';
import {
  PgnParser,
  emptyHeaders,
  startingPosition,
  type ChildNode,
  type Game,
  type PgnNodeData,
} from 'chessops/pgn';
import { makeSanAndPlay, parseSan } from 'chessops/san';
import { positionFen } from '../editor/position';
import { readFen, singleNode } from './fen';
import { scanPgn } from './pgnSyntax';
import type { ImportEntry } from './types';
import { chessFen } from '../../services/chessPosition';

// Move numbers are discarded by the tolerant parser. Check them against the
// starting FEN's ply and the RAV structure, without implementing chess rules.
function checkMoveNumbers(
  tokens: string[],
  fullmoves: number,
  black: boolean,
): string[] {
  const errors: string[] = [];
  let ply = 2 * (fullmoves - 1) + Number(black);
  let hasMove = false;
  const stack: { ply: number; hasMove: boolean }[] = [];
  for (const token of tokens) {
    if (
      token.startsWith('[') ||
      /^(?:\$\d+|[!?]+|1-0|0-1|1\/2-1\/2|\*)$/.test(token)
    )
      continue;
    if (token === '(') {
      if (!hasMove)
        errors.push('Una variante PGN requiere una jugada anterior.');
      stack.push({ ply, hasMove });
      ply--;
      hasMove = false;
    } else if (token === ')') {
      if (!hasMove) errors.push('La variante PGN está vacía.');
      const parent = stack.pop();
      if (parent) {
        ply = parent.ply;
        hasMove = parent.hasMove;
      }
    } else if (/^\d+\.(?:\.\.)?$/.test(token)) {
      const match = /^(\d+)\.(\.\.)?$/.exec(token)!;
      if (
        Number(match[1]) !== Math.floor(ply / 2) + 1 ||
        Boolean(match[2]) !== Boolean(ply % 2)
      ) {
        errors.push(
          `El número de jugada ${token} no coincide con la posición inicial y la secuencia de jugadas.`,
        );
      }
    } else if (token === '...') {
      if (ply % 2 === 0)
        errors.push(
          'Los puntos suspensivos indican negras, pero corresponde jugar a blancas.',
        );
    } else {
      ply++;
      hasMove = true;
    }
  }
  return errors;
}

export function readPgn(text: string, source: string): ImportEntry[] {
  let nodeCount = 0;
  const chunks = scanPgn(text);
  if (!chunks.length)
    throw new Error('No se encontraron partidas PGN en el contenido.');
  return chunks.map((chunk, index) => {
    const entry: ImportEntry = {
      source,
      pgn: chunk.text,
      label: `Partida ${index + 1}`,
      format: 'PGN',
      nodes: [],
      errors: [...chunk.errors],
      warnings: [],
    };
    if (entry.errors.length) return entry;
    const games: Game<PgnNodeData>[] = [];
    new PgnParser(
      (game, error) => {
        if (error)
          entry.errors.push('El PGN supera el presupuesto de complejidad.');
        games.push(game);
      },
      emptyHeaders,
      4_000_000,
    ).parse(chunk.text);
    const game = games[0];
    if (games.length !== 1 || !game)
      entry.errors.push('No se pudo identificar una partida PGN completa.');
    if (!game || entry.errors.length) return entry;
    const setup = chunk.headers.get('SetUp');
    const fen = chunk.headers.get('FEN');
    if (setup && setup !== '0' && setup !== '1')
      entry.errors.push('SetUp debe ser 0 o 1.');
    if (setup === '1' && !fen)
      entry.errors.push('SetUp "1" requiere una etiqueta FEN.');
    if (setup === '0' && fen)
      entry.errors.push('SetUp "0" es incompatible con una etiqueta FEN.');
    if (fen && setup === undefined)
      entry.warnings.push('Se usará la etiqueta FEN aunque falta SetUp "1".');
    const declaredResult = chunk.headers.get('Result');
    if (
      declaredResult &&
      !['*', '1-0', '0-1', '1/2-1/2'].includes(declaredResult)
    )
      entry.errors.push('La etiqueta Result no es válida.');
    if (declaredResult && chunk.result && declaredResult !== chunk.result)
      entry.errors.push(
        'La etiqueta Result no coincide con el resultado del texto.',
      );
    if (!chunk.result)
      entry.warnings.push(
        'El PGN no incluye marcador final de resultado; se importa como partida incompleta.',
      );
    if (!game.moves.children.length && !fen)
      entry.errors.push(
        'El PGN no contiene jugadas ni una posición FEN de inicio.',
      );
    entry.label = `${index + 1}. ${game.headers.get('White') ?? 'Blancas'} — ${game.headers.get('Black') ?? 'Negras'} · ${game.headers.get('Event') ?? 'Partida'}`;
    try {
      const root = readFen(fen ?? INITIAL_FEN);
      entry.errors.push(
        ...checkMoveNumbers(
          chunk.tokens,
          root.fullmoves,
          root.turn === 'black',
        ),
      );
      const startHeaders = new Map(game.headers);
      if (fen)
        startHeaders.set(
          'FEN',
          positionFen({ ...root, halfmoves: 0, fullmoves: 1 }),
        );
      const start = startingPosition(startHeaders);
      if (start.isErr || start.unwrap().rules !== 'chess')
        throw new Error(
          'Solo se admite PGN de ajedrez estándar con una posición inicial válida.',
        );
      if (entry.errors.length) return entry;
      start.unwrap().halfmoves = root.halfmoves;
      start.unwrap().fullmoves = root.fullmoves;
      entry.nodes.push(
        singleNode(root, positionFen(root), 'Inicio de la partida'),
      );
      type Frame = {
        node: ChildNode<PgnNodeData>;
        parent: number;
        position: Position;
        variation: number;
      };
      const frames: Frame[] = [];
      const enqueue = (
        node: Game<PgnNodeData>['moves'],
        parent: number,
        position: Position,
        variation: number,
      ) => {
        for (let child = node.children.length - 1; child >= 0; child--) {
          frames.push({
            node: node.children[child],
            parent,
            position: position.clone(),
            variation: variation + (child > 0 ? 1 : 0),
          });
        }
      };
      enqueue(game.moves, 0, start.unwrap(), 0);
      while (frames.length) {
        if (++nodeCount > 5000)
          throw new Error('Se admiten como máximo 5000 jugadas por contenido.');
        const frame = frames.pop()!;
        const pos = frame.position;
        const move = parseSan(pos, frame.node.data.san);
        if (!move || !pos.isLegal(move)) {
          entry.errors.push(
            `Jugada ilegal ${pos.fullmoves}${pos.turn === 'white' ? '.' : '...'} ${frame.node.data.san}${frame.variation ? ' en una variante' : ''}. No se importa una partida recortada.`,
          );
          continue;
        }
        const number = `${pos.fullmoves}${pos.turn === 'white' ? '.' : '...'}`;
        const san = makeSanAndPlay(pos, move);
        const position = readFen(chessFen(pos));
        const id = entry.nodes.length;
        entry.nodes.push({
          san,
          position,
          fen: positionFen(position),
          label: `${number} ${san}`,
          parent: frame.parent,
          children: [],
          variation: frame.variation,
        });
        entry.nodes[frame.parent].children.push(id);
        enqueue(frame.node, id, pos, frame.variation);
      }
    } catch (error) {
      entry.errors.push(
        error instanceof Error
          ? error.message
          : 'No se pudo reconstruir el PGN.',
      );
    }
    return entry;
  });
}
