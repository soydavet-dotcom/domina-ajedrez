import { Board } from 'chessops/board';
import { makeBoardFen, parsePiece } from 'chessops/fen';
import { positionFen } from '../editor/position';
import { readFen, singleNode } from './fen';
import type { AsciiMetadata, ImportEntry, MetadataField } from './types';

export const METADATA_FIELDS: MetadataField[] = [
  'turn',
  'castling',
  'ep',
  'halfmoves',
  'fullmoves',
];
export const EMPTY_METADATA: AsciiMetadata = {
  turn: '',
  castling: '',
  ep: '',
  halfmoves: '',
  fullmoves: '',
};

export function readAscii(text: string, source: string): ImportEntry {
  const entry: ImportEntry = {
    source,
    label: 'Tablero ASCII',
    format: 'ASCII',
    nodes: [],
    errors: [],
    warnings: [],
  };
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
  const board = Board.empty();
  for (let row = 0; row < 8; row++) {
    const cells = (lines[row] ?? '').replace(/\s/g, '');
    if (!/^[prnbqkPRNBQK.]{8}$/.test(cells)) {
      entry.errors.push(
        `La fila ASCII ${row + 1} debe contener ocho letras de piezas o puntos.`,
      );
      continue;
    }
    for (let col = 0; col < 8; col++) {
      if (cells[col] === '.') continue;
      const piece = parsePiece(cells[col]);
      if (piece) board.set((7 - row) * 8 + col, piece);
    }
  }
  const metadata: Partial<AsciiMetadata> = {};
  for (const line of lines.slice(8)) {
    const match =
      /^(turn|castling|ep|halfmoves|fullmoves)\s*:\s*(\S+)\s*$/.exec(line);
    if (!match) {
      entry.errors.push(`Metadato ASCII desconocido o inválido: ${line}`);
      continue;
    }
    const key = match[1] as MetadataField;
    if (metadata[key] !== undefined)
      entry.errors.push(`Metadato ASCII repetido: ${key}.`);
    metadata[key] = match[2];
  }
  if (!entry.errors.length)
    entry.ascii = { boardFen: makeBoardFen(board), metadata };
  return entry;
}

export function completeAscii(
  entry: ImportEntry,
  metadata: AsciiMetadata,
): { nodes: ImportEntry['nodes']; errors: string[] } {
  if (!entry.ascii || entry.errors.length)
    return { nodes: [], errors: entry.errors };
  const missing = METADATA_FIELDS.filter((field) => !metadata[field].trim());
  if (missing.length)
    return {
      nodes: [],
      errors: [
        `Completa los metadatos que faltan: ${missing.join(', ')}. No se infieren del tablero.`,
      ],
    };
  try {
    const position = readFen(
      `${entry.ascii.boardFen} ${METADATA_FIELDS.map((field) => metadata[field].trim()).join(' ')}`,
    );
    return {
      nodes: [singleNode(position, positionFen(position), 'Tablero ASCII')],
      errors: [],
    };
  } catch (error) {
    return {
      nodes: [],
      errors: [
        error instanceof Error ? error.message : 'Metadatos ASCII inválidos.',
      ],
    };
  }
}
