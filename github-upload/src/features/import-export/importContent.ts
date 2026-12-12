import { positionFen } from '../editor/position';
import { readAscii } from './ascii';
import { readFen, singleNode } from './fen';
import { readPgn } from './pgn';
import type { ImportReport } from './types';

export const MAX_IMPORT_BYTES = 1024 * 1024;

export function importContent(
  raw: string,
  source = 'Texto pegado',
): ImportReport {
  const text = raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .trim();
  if (!text) return { entries: [], errors: ['El contenido está vacío.'] };
  if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES)
    return { entries: [], errors: ['El contenido supera el límite de 1 MiB.'] };
  const lines = text
    .split('\n')
    .map((line, index) => ({ text: line.trim(), line: index + 1 }))
    .filter(
      (line) =>
        line.text && !line.text.startsWith('#') && !line.text.startsWith(';'),
    );
  const first = lines[0]?.text ?? '';
  try {
    if (first.startsWith('['))
      return { entries: readPgn(text, source), errors: [] };
    if (
      /^[prnbqkPRNBQK.]{8}$/.test(first.replace(/\s/g, '')) ||
      (lines.length >= 8 &&
        lines
          .slice(0, 8)
          .every((line) => line.text.replace(/\s/g, '').length === 8) &&
        !first.includes('/'))
    ) {
      return { entries: [readAscii(text, source)], errors: [] };
    }
    if (
      lines.some(
        (line) => (line.text.split(/\s+/)[0].match(/\//g)?.length ?? 0) >= 6,
      )
    ) {
      if (lines.length > 200)
        throw new Error(
          'Se admiten como máximo 200 posiciones FEN por contenido.',
        );
      return {
        entries: lines.map((line) => {
          try {
            const position = readFen(line.text);
            return {
              source,
              label: `Posición de la línea ${line.line}`,
              format: 'FEN' as const,
              nodes: [singleNode(position, positionFen(position))],
              errors: [],
              warnings: [],
            };
          } catch (error) {
            return {
              source,
              label: `Línea ${line.line} inválida`,
              format: 'FEN' as const,
              nodes: [],
              errors: [
                error instanceof Error ? error.message : 'FEN inválida.',
              ],
              warnings: [],
            };
          }
        }),
        errors: [],
      };
    }
    if (
      /^(?:\d+\.|[NBKRQ]?[a-h]?[1-8]?x?[a-h][1-8]|[O0o]-[O0o]|\{|;|%)/.test(
        first,
      )
    ) {
      return { entries: readPgn(text, source), errors: [] };
    }
    return {
      entries: [],
      errors: [
        'Formato no reconocido. Pega una FEN de seis campos, un PGN o un tablero ASCII de ocho filas.',
      ],
    };
  } catch (error) {
    return {
      entries: [],
      errors: [
        error instanceof Error
          ? error.message
          : 'No se pudo leer el contenido.',
      ],
    };
  }
}

/** Browser File API only: no fetch, upload, endpoint or external service. */
export async function importFiles(
  files: readonly File[],
): Promise<ImportReport> {
  if (files.length > 10)
    return {
      entries: [],
      errors: ['Selecciona como máximo diez archivos a la vez.'],
    };
  const report: ImportReport = { entries: [], errors: [] };
  if (
    files.reduce((total, file) => total + file.size, 0) >
    5 * MAX_IMPORT_BYTES
  ) {
    return {
      entries: [],
      errors: ['Los archivos seleccionados superan 5 MiB en total.'],
    };
  }
  for (const file of files) {
    if (!/\.(fen|pgn|txt)$/i.test(file.name)) {
      report.errors.push(`${file.name}: extensión no admitida.`);
      continue;
    }
    if (file.size > MAX_IMPORT_BYTES) {
      report.errors.push(`${file.name}: supera 1 MiB.`);
      continue;
    }
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      const result = importContent(text, file.name);
      report.entries.push(...result.entries);
      report.errors.push(
        ...result.errors.map((error) => `${file.name}: ${error}`),
      );
    } catch {
      report.errors.push(`${file.name}: no se pudo leer como texto UTF-8.`);
    }
  }
  return report;
}
