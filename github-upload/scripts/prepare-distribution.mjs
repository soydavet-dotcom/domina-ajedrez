// GPL-3.0-or-later. Publish corresponding source beside the browser binaries.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const lock = JSON.parse(
  await readFile(path.join(root, 'package-lock.json'), 'utf8'),
);
const pinned = JSON.parse(
  await readFile(path.join(root, 'sources.lock.json'), 'utf8'),
);
const output = path.join(root, 'public/sources');
await mkdir(output, { recursive: true });
const records = [];
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function obtain(name, url, expected, algorithm = 'sha256') {
  const destination = path.join(output, name);
  const valid = (bytes) =>
    createHash(algorithm)
      .update(bytes)
      .digest(algorithm === 'sha512' ? 'base64' : 'hex') === expected;
  let bytes;
  try {
    bytes = await readFile(destination);
  } catch {
    /* Download missing source. */
  }
  if (!bytes || !valid(bytes)) {
    const response = await fetch(url, { signal: AbortSignal.timeout(300_000) });
    if (!response.ok)
      throw new Error(`No se puede obtener ${name}: HTTP ${response.status}`);
    bytes = Buffer.from(await response.arrayBuffer());
    if (!valid(bytes)) throw new Error(`Integridad incorrecta: ${name}`);
    await writeFile(destination, bytes);
  }
  records.push({ name, url, bytes: bytes.length, sha256: sha256(bytes) });
}

for (const item of pinned.files) await obtain(item.name, item.url, item.sha256);
// npm archives contain the exact TypeScript/CSS/SVG sources used by this build.
for (const name of [
  '@lichess-org/chessground',
  'chessops',
  '@badrap/result',
  'react',
  'react-dom',
  'scheduler',
]) {
  const entry = lock.packages[`node_modules/${name}`];
  if (!entry?.integrity?.startsWith('sha512-'))
    throw new Error(`Falta integridad de ${name}`);
  await obtain(
    `${name.replaceAll('/', '-').replace('@', '')}-${entry.version}.tgz`,
    entry.resolved,
    entry.integrity.slice(7),
    'sha512',
  );
}
for (const name of [
  'LICENSE',
  'THIRD_PARTY_LICENSES.md',
  'SOURCE_CODE.md',
  'sources.lock.json',
]) {
  await cp(path.join(root, name), path.join(output, name));
}
await mkdir(path.join(output, 'licenses'), { recursive: true });
for (const name of [
  '@lichess-org/chessground',
  'chessops',
  '@badrap/result',
  'react',
  'react-dom',
  'scheduler',
  'stockfish',
]) {
  const folder = path.join(root, 'node_modules', name);
  const names = (await readdir(folder)).filter((file) =>
    /^(licen[cs]e|copying|notice|authors)(\.|$)/i.test(file),
  );
  if (!names.length) throw new Error(`No se encontró licencia: ${name}`);
  for (const file of names)
    await cp(
      path.join(folder, file),
      path.join(
        output,
        'licenses',
        `${name.replaceAll('/', '-').replace('@', '')}-${file}`,
      ),
    );
}
await import('./export-source.mjs');
const archive = `domina-ajedrez-${pkg.version}-source.tar.gz`;
const result = spawnSync(
  'tar',
  [
    '-czf',
    path.join(output, archive),
    '-C',
    path.join(root, 'release/github-upload'),
    '.',
  ],
  { stdio: 'inherit' },
);
if (result.status !== 0)
  throw new Error('No se pudo archivar el código fuente de la aplicación');
const bytes = await readFile(path.join(output, archive));
records.push({ name: archive, bytes: bytes.length, sha256: sha256(bytes) });
await writeFile(
  path.join(output, 'manifest.json'),
  JSON.stringify(
    { application: pkg.version, engine: pinned.engine, files: records },
    null,
    2,
  ) + '\n',
);
await writeFile(
  path.join(output, 'index.html'),
  `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Código fuente y licencias</title><body><h1>DÓMINA | AJEDREZ ${pkg.version}: código fuente</h1><p>Software libre GPL-3.0-or-later, sin garantía. Descargas gratuitas, sin cuentas. Fuentes correspondientes del motor Stockfish ${pinned.engine.version}, revisión ${pinned.engine.commit}, sin parches.</p><p><a href="LICENSE">GPLv3</a> · <a href="THIRD_PARTY_LICENSES.md">Licencias y atribuciones</a> · <a href="SOURCE_CODE.md">Instrucciones de reconstrucción</a> · <a href="manifest.json">Versiones, tamaños y SHA-256</a></p><ul>${records.map((file) => `<li><a href="${file.name}">${file.name}</a> (${file.bytes} bytes)</li>`).join('')}</ul><p>El archivo de la aplicación incluye los scripts de instalación, preparación y reconstrucción del motor. Las redes NNUE se descargan aquí por separado y se colocan en src/ del archivo de Stockfish para compilarlo.</p><p><a href="/">Volver a la aplicación</a></p></body></html>`,
);
await writeFile(
  path.join(root, 'public/version.json'),
  JSON.stringify({
    application: pkg.version,
    stockfish: pinned.engine.version,
    stockfishCommit: pinned.engine.commit,
  }) + '\n',
);
console.log(
  `Distribución ${pkg.version}: ${records.length} archivos de fuentes/redes verificados, accesibles en /sources/index.html.`,
);
