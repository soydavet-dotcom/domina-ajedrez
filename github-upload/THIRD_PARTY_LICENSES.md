# Licencias de terceros — distribución 1.0.0

La aplicación propia se licencia GPL-3.0-or-later. Cada componente conserva su copyright y licencia originales; no se reclama su autoría. LICENSE contiene el texto íntegro GPLv3 sin modificar. `/sources/index.html` ofrece fuentes, redes, manifiesto de hashes y copias literales de licencias de ejecución en `licenses/`, sin cuentas ni pago.

| Componente distribuido     | Versión                                | Licencia y atribución                                                                                                                                  |
| -------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| @lichess-org/chessground   | 10.5.0                                 | GPL-3.0-or-later; autores Chessground/Lichess según LICENSE original                                                                                   |
| Chessops                   | 0.15.2                                 | GPL-3.0-or-later; Niklas Fiekas y colaboradores                                                                                                        |
| Stockfish.js / Stockfish   | 19.0.2 / 19                            | GPL-3.0 para el motor; Nathan Rugg, Chess.com y colaboradores de Stockfish, según Copying.txt/AUTHORS. Utilidades auxiliares MIT según README upstream |
| Redes NNUE Full y Lite     | nn-1a298aa575a0 / nn-61e7af4bb97d      | Distribuidas como parte del motor bajo GPLv3; Full de Stockfish y Lite de Chris Bao (sscg13), según upstream; bytes y hashes en sources.lock.json      |
| Piezas Cburnett            | CSS/SVG incluido en Chessground 10.5.0 | Colin M. L. Burnett, GPL-2.0-or-later; se usa la opción GPLv3 compatible                                                                               |
| Tema brown y base CSS      | Chessground 10.5.0                     | GPL-3.0-or-later del paquete; sin modificaciones                                                                                                       |
| React / React DOM          | 19.3.1                                 | MIT; Meta Platforms, Inc. y afiliados según LICENSE original                                                                                           |
| scheduler / @badrap/result | Versiones exactas del lockfile         | MIT; copyrights originales conservados en sus licencias                                                                                                |

Las versiones transitivas de ejecución son scheduler **0.28.0** y @badrap/result **0.3.1**. Sus URLs e integridad SHA-512 constan en package-lock.json. El manifiesto `/sources/manifest.json` identifica los archivos concretos servidos y SHA-256. No se incorporan logotipos de Lichess/Chess.com ni imágenes de tablero de Lila; estas últimas tienen otra licencia y no se usan.

## Fuente correspondiente GPL

- Stockfish.js está fijado al commit completo `6ab3d63f7fe06d609b113f1caff2eac039542843`, tag v19.0.2. Se distribuyen sus fuentes originales, build.js, Makefiles y glue Emscripten, AUTHORS, licencia y ambas redes necesarias, sin parches al motor.
- `scripts/prepare-engine.mjs` reproduce los artefactos originales npm sin modificar. `scripts/prepare-distribution.mjs` obtiene/verifica y publica fuentes/redes. `scripts/rebuild-stockfish.sh` aporta la receta de compilación desde C++ con Emscripten 6.0.9 y Terser 5.51.2. [SOURCE_CODE.md](SOURCE_CODE.md) describe dependencias, comandos y límites de verificación.
- El archivo `domina-ajedrez-1.0.0-source.tar.gz` contiene las fuentes de la aplicación combinada, sus modificaciones y scripts/lockfile. Los archivos npm de Chessground y Chessops incluyen las fuentes exactas TS/CSS/SVG; sus textos y avisos originales se conservan.
- Se ofrece acceso equivalente a fuentes junto al binario, conforme al método de GPLv3 sección 6(d). Quien redistribuya debe mantener esa disponibilidad y no limitar los derechos de GPL. Conservar fuentes y avisos de cada versión distribuida; enlazar únicamente master no basta.
- No se declara ejecutada la recompilación C++ en este entorno. Los binarios servidos son los oficiales de la versión fijada; no se garantiza identidad byte a byte de recompilaciones independientes.

## Herramientas de desarrollo

No se importan en el bundle de ejecución. Sus versiones exactas están fijadas por package-lock.json.

| Herramienta                                                    | Licencia   |
| -------------------------------------------------------------- | ---------- |
| Vite, plugin-react, Vitest                                     | MIT        |
| TypeScript, Playwright                                         | Apache-2.0 |
| ESLint, typescript-eslint, Prettier, globals y DefinitelyTyped | MIT        |
| @axe-core/playwright 4.14.1 y axe-core 4.14.1                  | MPL-2.0    |

Si se redistribuyen herramientas o node_modules, conservar también sus licencias/NOTICE y cumplir las obligaciones de sus dependencias transitivas. Para MPL, ofrecer modificaciones de archivos cubiertos si las hubiera; aquí no se modificaron. Para MIT, mantener copyright y permiso. Para Apache-2.0, mantener licencia, avisos y NOTICE cuando exista y señalar cambios. Esta entrega distribuye fuentes propias y lockfile, no node_modules.

## Referencias oficiales contrastadas

- [Stockfish.js v19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2), Copying.txt, AUTHORS y README.
- [Chessground](https://github.com/lichess-org/chessground), paquete 10.5.0 con fuentes/licencia.
- [Chessops](https://github.com/niklasf/chessops), paquete 0.15.2 con fuentes/licencia.
- [Excepción Cburnett en Lila](https://github.com/lichess-org/lila/blob/master/COPYING.md).
- [GPLv3](https://www.gnu.org/licenses/gpl-3.0.html), [MIT](https://opensource.org/license/mit), [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0), [MPL-2.0](https://www.mozilla.org/en-US/MPL/2.0/).

Fecha de revisión: 2026-12-13. Los textos literales instalados prevalecen sobre los resúmenes de esta tabla. El inventario histórico de decisiones está en THIRD_PARTY_NOTICES.md; para la distribución actual consultar este documento y el manifiesto generado.
