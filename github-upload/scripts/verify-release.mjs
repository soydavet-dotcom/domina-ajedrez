import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const json = async (file) =>
  JSON.parse(await readFile(path.join(root, file), 'utf8'));
const pkg = await json('package.json');
const lock = await json('package-lock.json');
const version = await json('dist/version.json');
assert.equal(pkg.version, '1.0.0');
assert.equal(lock.version, pkg.version);
assert.equal(lock.packages[''].version, pkg.version);
assert.equal(version.application, pkg.version);
assert.equal(version.stockfish, '19.0.2');
const audit = await json('dist/build-audit.json');
assert.equal(audit.testModulesIncluded, false);
const sources = await json('dist/sources/manifest.json');
assert.equal(sources.application, pkg.version);
assert.equal(sources.engine.commit, '6ab3d63f7fe06d609b113f1caff2eac039542843');
for (const item of sources.files) {
  const bytes = await readFile(path.join(root, 'dist/sources', item.name));
  assert.equal(bytes.length, item.bytes, item.name);
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    item.sha256,
    item.name,
  );
}
const engine = await json('dist/engine-manifest.json');
for (const [name, expected] of Object.entries(engine.files)) {
  const bytes = await readFile(
    path.join(root, 'dist/engine', engine.directory, name),
  );
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    expected.sha256,
    name,
  );
}
const secretPatterns = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /gh[pousr]_[A-Za-z0-9]{30,}/,
  /github_pat_[A-Za-z0-9_]{40,}/,
  /AKIA[0-9A-Z]{16}/,
  /sk_live_[A-Za-z0-9]{20,}/,
];
let inspected = 0;
async function scan(folder, generated = false) {
  for (const entry of await readdir(path.join(root, folder), {
    withFileTypes: true,
  })) {
    const relative = path.join(folder, entry.name);
    assert.ok(!entry.isSymbolicLink(), `Enlace no admitido: ${relative}`);
    if (entry.isDirectory()) {
      if (!generated || !['engine', 'sources'].includes(entry.name))
        await scan(relative, generated);
    } else {
      assert.ok(
        !/^\.env(?:\.|$)/.test(entry.name),
        'Archivo de entorno en distribución',
      );
      if (
        /\.(?:js|mjs|ts|tsx|json|html|css|yml|yaml|md|sh|txt)$/.test(entry.name)
      ) {
        const text = await readFile(path.join(root, relative), 'utf8');
        assert.ok(
          !secretPatterns.some((pattern) => pattern.test(text)),
          `Posible credencial en ${relative}; revisar sin imprimirla`,
        );
        inspected++;
      }
      if (generated)
        assert.ok(
          (await stat(path.join(root, relative))).size < 100_000_000,
          `Archivo de 100 MB o mayor: ${relative}`,
        );
    }
  }
}
await scan('release/github-upload');
await scan('dist', true);
for (const item of sources.files)
  assert.ok(item.bytes < 100_000_000, item.name);
console.log(
  `Release ${pkg.version}: versiones, ${sources.files.length} fuentes/redes, seis JS/WASM, exclusión de tests y ${inspected} archivos de texto sin patrones de credenciales conocidos verificados. No certifica publicación ni ausencia absoluta de secretos.`,
);
