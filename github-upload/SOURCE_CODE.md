# Código fuente correspondiente

La distribución 1.0.0 ofrece, desde el enlace «Código fuente y licencias» del pie, `/sources/index.html`, sin pago ni inicio de sesión:

- `domina-ajedrez-1.0.0-source.tar.gz`: aplicación, pruebas, configuración, lockfile y scripts de instalación/compilación.
- `stockfish-19.0.2-source.tar.gz`: archivo original completo de Stockfish.js, revisión `6ab3d63f7fe06d609b113f1caff2eac039542843` (tag anotado v19.0.2), C++, Makefiles, glue Emscripten, build.js, AUTHORS y GPL. Sin parches.
- `nn-1a298aa575a0.nnue`: red Full de 98.511.183 bytes. SHA-256 `1a298aa575a085434d29027978dc36867fe9c5bcea9376654b7a8eba1e52dfc2`.
- `nn-61e7af4bb97d.nnue`: red Lite de 1.166.381 bytes. SHA-256 `61e7af4bb97d51eeeb25d322916f86513b5cd3a827ce189c98c6e31946f99e5b`.
- Archivos npm exactos de Chessground 10.5.0, Chessops 0.15.2 y dependencias de ejecución, con fuentes TS/CSS/SVG, licencias y avisos. Las versiones transitivas efectivas figuran en package-lock.json y el manifiesto de fuentes.

`sources.lock.json` fija URLs y hashes completos. `scripts/prepare-distribution.mjs` verifica esos hashes y las integridades SHA-512 del lockfile npm, publica los archivos localmente junto a los binarios y genera `/sources/manifest.json`. Los archivos generados no se suben a Git. Ninguno se descarga durante el uso ordinario del tablero; el usuario debe elegir el enlace de fuentes.

## Reproducir la distribución utilizada

Con Node.js 24.x y npm:

```sh
npm ci
npm run build
npm run release:verify
```

La instalación obtiene `stockfish@19.0.2` con la integridad fijada. `scripts/prepare-engine.mjs` copia sin modificar los seis JS/WASM oficiales y emite tamaños/SHA-256 en `/engine-manifest.json`. Este procedimiento reproduce los artefactos del motor que sirve la aplicación sin requerir recompilar C++.

## Recompilar el motor a partir de sus fuentes

Requiere Linux o WSL, Node.js, make, Python y el [SDK oficial Emscripten](https://emscripten.org/docs/getting_started/downloads.html). El build.js de esta revisión exige **Emscripten 6.0.9**; el paquete fija Terser **5.51.2**. Instalar/activar esa versión con `emsdk install 6.0.9`, `emsdk activate 6.0.9` y cargar `emsdk_env.sh`.

Después de `npm ci` y `npm run release:prepare`, ejecutar:

```sh
sh scripts/rebuild-stockfish.sh
```

El script extrae la fuente fijada, coloca ambas redes en `src/` y ejecuta los comandos oficiales:

```sh
node build.js -f --no-split
node build.js -f --single-threaded --no-split
node build.js -f --lite --single-threaded --no-split
```

Conserva los resultados en `release/stockfish-rebuild/`. El archivo original incluye un enlace simbólico para los ejemplos: extraerlo con tar en Linux evita restricciones de enlaces de Windows. El mecanismo oficial `--split=N` está disponible para otros hostings, pero esta distribución usa archivos sin dividir.

La recompilación C++ no se ha ejecutado en este equipo Windows sin emcc/make/WSL. No se promete identidad byte por byte de una recompilación: upstream introduce datos de compilación y el entorno puede influir. Los binarios distribuidos siguen siendo los originales npm; cualquier recompilación que se publique requiere comparar sus hashes/documentar diferencias y repetir las pruebas reales Full. No se han sustituido silenciosamente por Lite.

## Distribución y conservación

Mantén las fuentes, redes, avisos y scripts accesibles mientras distribuyas la versión correspondiente; un enlace a una rama mutable no los sustituye. Si distribuyes dist por otro medio, entrega también `dist/sources/`, `LICENSE`, los avisos y el código de esa versión. Publicar el código de la aplicación en GitHub complementa esta entrega, pero el archivo servido junto al binario es el que corresponde al build exacto.

Fuentes oficiales consultadas el 2026-12-13: [Stockfish.js v19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2), su `build.js`, `src/evaluate.h`, `scripts/net.sh`, y la [GPLv3, sección 6](https://www.gnu.org/licenses/gpl-3.0.html#section6).
