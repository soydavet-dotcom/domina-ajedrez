#!/bin/sh
# GPL-3.0-or-later. Run on Linux/WSL with the official Emscripten SDK active.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
work="$root/release/stockfish-rebuild"
mkdir -p "$work"
if ! emcc --version | head -1 | grep -q '6.0.9'; then
  echo 'Activate official emsdk 6.0.9 before rebuilding.' >&2
  exit 1
fi
tar -xzf "$root/public/sources/stockfish-19.0.2-source.tar.gz" -C "$work"
cd "$work/stockfish.js-6ab3d63f7fe06d609b113f1caff2eac039542843"
cp "$root/public/sources/nn-1a298aa575a0.nnue" src/
cp "$root/public/sources/nn-61e7af4bb97d.nnue" src/
npm install --ignore-scripts --no-audit --no-fund
node build.js -f --no-split
node build.js -f --single-threaded --no-split
node build.js -f --lite --single-threaded --no-split
echo 'Rebuilt files are in release/stockfish-rebuild/stockfish.js-*/src/.'
echo 'These are rebuilds; do not replace the distributed upstream binaries without QA.'
