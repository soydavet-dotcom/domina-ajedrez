import { cp, mkdir, readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.resolve(root, 'release/github-upload');
if (!output.startsWith(path.resolve(root, 'release') + path.sep))
  throw new Error('Ruta insegura');
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
const excluded = new Set(['assets.generated.ts']);
const files = [];
async function copy(relative) {
  const absolute = path.join(root, relative);
  const entry = await readdir(absolute, { withFileTypes: true });
  for (const item of entry) {
    if (item.isSymbolicLink())
      throw new Error('No se exportan enlaces simbólicos');
    if (excluded.has(item.name)) continue;
    const file = path.join(relative, item.name);
    if (item.isDirectory()) await copy(file);
    else {
      await mkdir(path.dirname(path.join(output, file)), { recursive: true });
      await cp(path.join(root, file), path.join(output, file));
      files.push(file);
    }
  }
}
const rootFiles = new Set([
  'index.html',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vercel.json',
  'vite.config.ts',
  'playwright.config.ts',
  'playwright.performance.config.ts',
  'sources.lock.json',
  'eslint.config.js',
  '.prettierrc.json',
  'LICENSE',
  '.gitignore',
  '.gitattributes',
  '.vercelignore',
  '.prettierignore',
  '.nvmrc',
  '.npmrc',
]);
for (const item of await readdir(root, { withFileTypes: true })) {
  if (
    item.isFile() &&
    (item.name.endsWith('.md') || rootFiles.has(item.name))
  ) {
    await cp(path.join(root, item.name), path.join(output, item.name));
    files.push(item.name);
  }
}
for (const directory of ['src', 'scripts', 'public/examples', '.github'])
  await copy(directory);
const bytes = (
  await Promise.all(
    files.map(async (file) => (await readFile(path.join(output, file))).length),
  )
).reduce((a, b) => a + b, 0);
console.log(
  `${files.length} archivos de fuentes (${bytes} bytes) en release/github-upload. Sin node_modules, .git, credenciales, dist ni WASM. No se ha publicado nada.`,
);
