import type { EditorPosition } from '../editor/position';

export type ImportFormat = 'FEN' | 'PGN' | 'ASCII';
export type MetadataField =
  'turn' | 'castling' | 'ep' | 'halfmoves' | 'fullmoves';
export type AsciiMetadata = Record<MetadataField, string>;

export interface ImportedNode {
  san?: string;
  position: EditorPosition;
  fen: string;
  label: string;
  parent: number | null;
  children: number[];
  variation: number;
}

export interface ImportEntry {
  pgn?: string;
  source: string;
  label: string;
  format: ImportFormat;
  nodes: ImportedNode[];
  errors: string[];
  warnings: string[];
  ascii?: { boardFen: string; metadata: Partial<AsciiMetadata> };
}

export interface ImportReport {
  entries: ImportEntry[];
  errors: string[];
}

export interface ImportedGameSession {
  entry: ImportEntry;
  cursor: number;
}
