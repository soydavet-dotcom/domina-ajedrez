/** Lexical coverage and framing only. Chessops parses PGN and validates moves.
 * Unknown tokens are errors, never silently discarded by its tolerant parser.
 */
export interface PgnChunk {
  text: string;
  tokens: string[];
  errors: string[];
  headers: Map<string, string>;
  result?: string;
}

export function scanPgn(text: string): PgnChunk[] {
  const chunks: PgnChunk[] = [];
  let tokens: string[] = [];
  let errors: string[] = [];
  let headers = new Map<string, string>();
  let depth = 0;
  let moves = false;
  let result: string | undefined;
  const flush = () => {
    if (!tokens.length && !errors.length) return;
    if (depth) errors.push('Hay una variante PGN sin cerrar.');
    chunks.push({ text: tokens.join(' '), tokens, errors, headers, result });
    if (chunks.length > 100)
      throw new Error('Se admiten como máximo 100 partidas por contenido.');
    tokens = [];
    errors = [];
    headers = new Map();
    depth = 0;
    moves = false;
    result = undefined;
  };

  let offset = 0;
  while (offset < text.length) {
    if (errors.length > 20)
      throw new Error(
        'El PGN contiene demasiados errores de sintaxis; revisa el archivo antes de importarlo.',
      );
    const rest = text.slice(offset);
    const space = /^\s+/.exec(rest);
    if (space) {
      offset += space[0].length;
      continue;
    }
    const char = rest[0];
    if (
      char === ';' ||
      (char === '%' && (offset === 0 || text[offset - 1] === '\n'))
    ) {
      const end = text.indexOf('\n', offset);
      offset = end < 0 ? text.length : end + 1;
      continue;
    }
    if (char === '{') {
      const end = text.indexOf('}', offset + 1);
      if (end < 0) {
        errors.push('Hay un comentario PGN sin cerrar.');
        break;
      }
      if (text.slice(offset + 1, end).includes('{'))
        errors.push('Los comentarios PGN no pueden anidarse.');
      offset = end + 1;
      continue;
    }

    const header = /^\[([A-Za-z][A-Za-z0-9_]*)\s+"((?:\\.|[^"\\])*)"\s*\]/.exec(
      rest,
    );
    const number = /^\d+\.(?:\.\.)?/.exec(rest) ?? /^\.\.\./.exec(rest);
    const outcome = /^(?:1-0|0-1|1\/2-1\/2|\*)(?=$|[\s{[])/.exec(rest);
    const san =
      /^(?:[NBKRQ]?[a-h]?[1-8]?[-x]?[a-h][1-8](?:=?[nbrqNBRQ])?|[O0o]-[O0o](?:-[O0o])?)[+#]?(?=$|[\s{}();$!?])/.exec(
        rest,
      );
    const annotation = /^(?:\$\d{1,4}|[!?]{1,2})(?=$|[\s{}();$!?])/.exec(rest);

    if (
      (header && (moves || result)) ||
      (result && depth === 0 && (number || san || !annotation))
    )
      flush();
    if (header) {
      if (depth)
        errors.push('Una etiqueta PGN aparece dentro de una variante.');
      const key = header[1];
      if (headers.has(key)) errors.push(`La etiqueta ${key} está repetida.`);
      headers.set(key, header[2].replace(/\\(["\\])/g, '$1'));
      tokens.push(header[0]);
      offset += header[0].length;
    } else if (number) {
      tokens.push(number[0]);
      offset += number[0].length;
    } else if (outcome) {
      if (depth)
        errors.push(
          'Un resultado PGN no puede aparecer dentro de una variante.',
        );
      else result = outcome[0];
      tokens.push(outcome[0]);
      offset += outcome[0].length;
    } else if (san) {
      moves = true;
      tokens.push(san[0]);
      offset += san[0].length;
    } else if (annotation) {
      tokens.push(annotation[0]);
      offset += annotation[0].length;
    } else if (char === '(' || char === ')') {
      depth += char === '(' ? 1 : -1;
      if (depth < 0) {
        errors.push('Hay un cierre de variante PGN sin apertura.');
        depth = 0;
      }
      if (depth > 64)
        throw new Error('El PGN supera el límite de 64 niveles de variantes.');
      tokens.push(char);
      offset++;
    } else {
      const bad = /^[^\s(){};]+/.exec(rest)?.[0] ?? char;
      const line = text.slice(0, offset).split('\n').length;
      errors.push(
        `Token PGN no reconocido en línea ${line}: ${bad.slice(0, 80)}.`,
      );
      offset += bad.length;
    }
  }
  flush();
  return chunks;
}
