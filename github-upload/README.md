# DÓMINA | AJEDREZ

Base de una SPA de edición de posiciones y análisis local de ajedrez. Código propio bajo GPL-3.0-or-later, sin garantía; consultar LICENSE y THIRD_PARTY_NOTICES.md.

Estado actual: editor libre, importación local de FEN/PGN/ASCII y modo Análisis con jugadas legales, destinos, SAN, variantes, coronación y finales. Chessops mantiene las posiciones y reglas, y Chessground representa el tablero marrón con Cburnett. Stockfish 19 Full NNUE está conectado mediante un Worker UCI real; se activa con «Iniciar análisis del motor». Los resultados concretos de verificación están en PROGRESS.md.

## Requisitos y arranque

Node.js 24.x (LTS, versión mayor fijada para Vercel), npm y acceso al registro npm. Stockfish Full implica una descarga considerable y requiere un navegador moderno con WASM. No se necesitan API keys, backend ni cuentas de aplicación.

```sh
npm install
npm run dev
```

Abrir http://127.0.0.1:5173. El servidor se enlaza solo a loopback. Para probar desde otro dispositivo de la red se necesitará configurar HTTPS y un host accesible; HTTP sobre una IP de red no habilita el contexto seguro requerido por SharedArrayBuffer.

package-lock.json ya existe y las dependencias directas están fijadas a las versiones instaladas y comprobadas: React 19.3.1, Chessground 10.5.0, Chessops 0.15.2 y Stockfish 19.0.2. Para instalaciones posteriores usa `npm ci` (en PowerShell restringido, `npm.cmd ci`). El bloqueo DNS de etapas anteriores queda como registro histórico, no como estado actual del proyecto instalado.

## Importación local

Pulsa **Importar**, pega texto FEN/PGN/ASCII o selecciona archivos `.fen`, `.pgn` y `.txt`. También puedes soltarlos sobre la aplicación. Revisa el selector y la vista previa; la posición actual solo se sustituye al pulsar **Importar posición** y pasar la validación. Las entradas incorrectas quedan bloqueadas sin ocultar las demás entradas válidas.

Los PGN respetan SetUp/FEN y permiten navegar desde la posición inicial por todas las jugadas y variantes, y analizar la posición seleccionada. El ASCII solicita explícitamente los metadatos ausentes. Los archivos se procesan en memoria del navegador; no se suben a servidores. Consulta [IMPORT_FORMATS.md](IMPORT_FORMATS.md) para la especificación, ejemplos descargables, límites y pruebas.

## Comandos configurados

| Comando                | Propósito                                                   |
| ---------------------- | ----------------------------------------------------------- |
| npm run dev            | Prepara los binarios y arranca Vite en 5173                 |
| npm run build          | Prepara binarios, comprueba tipos y genera dist             |
| npm run preview        | Sirve dist en 4173 con las mismas cabeceras                 |
| npm test               | Ejecuta los tests unitarios con Vitest                      |
| npm run test:watch     | Vitest interactivo                                          |
| npm run test:e2e       | Prueba de carga, aislamiento y MIME WASM con Playwright     |
| npm run lint           | ESLint con configuración plana y TypeScript                 |
| npm run format         | Aplica Prettier                                             |
| npm run format:check   | Comprueba formato                                           |
| npm run engine:prepare | Copia JS/WASM Full y reserva Lite desde Stockfish instalado |

Instalar el navegador de pruebas una vez mediante `npx playwright install chromium`. Las pruebas E2E inician el servidor de desarrollo automáticamente. En CI no reutilizan servidores existentes.

## Estructura

src/components compone el espacio de trabajo. src/features/board integra Chessground y las herramientas; analysis mantiene el árbol de posiciones Chessops y sus controles, e history muestra el historial SAN. import-export procesa los formatos locales. services contiene la proyección de posiciones a FEN; styles contiene CSS y tests las pruebas unitarias y E2E. Los directorios sin implementación conservan únicamente .gitkeep.

## Editor de posiciones

El modo inicial es Editor. Arrastrar cualquiera de las 12 piezas de la paleta al tablero utiliza dragNewPiece de Chessground, con reemplazo de la casilla de destino. También se puede seleccionar una pieza y tocar/clicar la casilla. Elegir «Mover piezas» permite trasladar piezas libremente, sin promoción ni enroque automático. «Borrar piezas», clic derecho o soltar una pieza existente fuera del tablero la eliminan.

Los controles editan turno, cuatro derechos de enroque, casilla al paso y contadores. El campo FEN es de solo lectura y refleja todos los campos del borrador; se puede seleccionar y copiar. «Vaciar tablero» deja el tablero vacío, sin derechos de enroque ni captura al paso, turno blanco y contadores 0/1. «Posición inicial» restaura todos los datos iniciales. Ambas operaciones se pueden deshacer.

Deshacer/rehacer conserva piezas y todos los metadatos. Una nueva modificación descarta el futuro; cambiar de herramienta, orientación o visibilidad de coordenadas no añade entradas al historial. El historial del editor es distinto del árbol SAN del modo Análisis, donde retroceder y jugar otra continuación conserva las variantes anteriores.

«Analizar posición» y la pestaña Análisis están deshabilitados mientras existan errores. El cambio de modo vuelve a validar con Chessops y conserva los metadatos completos. En Análisis solo se permiten jugadas legales; volver a Editor copia la posición actual. Si se modifica el borrador y se vuelve a Análisis comienza un árbol nuevo; sin cambios se conserva el existente. El cambio de modo no descarga el motor hasta pulsar «Iniciar análisis del motor».

## Análisis del tablero

Selecciona una pieza para ver los destinos legales, mueve por arrastre o clic/toque y consulta SAN y FEN. Se implementan capturas, enroques, captura al paso y selección explícita de las cuatro piezas de coronación. Inicio/Anterior/Siguiente/Final y el selector de posiciones permiten navegar y crear variantes sin borrar otras ramas.

Se muestran jaque, mate, ahogado y tablas reconocidas. Las repeticiones se calculan sobre la rama real del PGN o las jugadas realizadas desde la raíz; no se inventa un historial anterior a una FEN. Las tablas reclamables y automáticas se tratan por separado. Consulta [ANALYSIS.md](ANALYSIS.md) para las reglas aplicadas, límites, arquitectura, ejemplos FEN y pruebas.

La validación usa parseBoardFen, parseFen y Chess.fromSetup de Chessops. Se detallan ausencia/duplicación de reyes y peones en las filas extremas. Se comprueban además los reyes/torres requeridos por cada derecho y la coherencia de casilla al paso, turno, último peón, casilla de origen vacía y contador cero. Una casilla al paso tras avance doble no requiere que exista un peón adyacente capaz de capturar. No se borran silenciosamente derechos ni casillas inconsistentes. La comprobación no constituye una prueba de alcanzabilidad histórica de la posición.

Tras recuperar la instalación:

```sh
npm test
npm run test:e2e -- src/tests/e2e/editor.spec.ts
npm run build
```

Las pruebas unitarias cubren FEN, errores e historial. Las E2E cubren arrastre de las 12 piezas, reemplazo, movimiento libre, borrado, deshacer/rehacer, metadatos, cambio de modo y colocación/borrado por toque tras girar. Ya se han ejecutado en Chrome; los resultados actuales están en PROGRESS.md.

## Verificación visual

`npm run test:e2e -- src/tests/e2e/workspace.spec.ts` verifica geometría del tablero, piezas y recursos cargados, coordenadas, orientación, selector de modo y ausencia de desbordamiento horizontal en 1440×900, 768×1024, 390×844 y 320×740. Genera capturas completas adjuntas a los resultados de Playwright en test-results. La suite de importación añade una captura del diálogo en móvil; se ha revisado visualmente. La emulación no sustituye una prueba en un dispositivo físico.

El CSS de composición usa modo oscuro sobrio, panel a la derecha en escritorio y debajo del tablero hasta 960px. El tablero y las piezas se dibujan exclusivamente con Chessground y sus recursos oficiales. La franja de evaluación permanece vacía hasta disponer de resultados reales.

Esta distribución actualiza la estructura inicialmente propuesta en ARCHITECTURE.md: las reglas y adaptadores se ubican cerca de cada feature y los servicios compartidos se reservan en services. La importación utiliza adaptadores tipados en features/import-export.

## Stockfish Full y reproducibilidad

Se solicita exactamente stockfish@19.0.2. La publicación oficial v19.0.2 y su README documentan el motor Stockfish 19 y sus artefactos Full. `postinstall`, `predev` y `prebuild` ejecutan scripts/prepare-engine.mjs. Este script verifica la versión y copia desde node_modules/stockfish/bin los pares stockfish-19.js/.wasm, stockfish-19-single.js/.wasm y stockfish-19-lite-single.js/.wasm, además de Copying.txt, a public/engine/VERSION-HASH. No recompila ni modifica el motor. Si falta un archivo, falla explícitamente.

El lockfile fija la integridad del paquete npm. El script registra SHA-256 y tamaño de cada archivo copiado en public/engine-manifest.json, junto con versión e integridad del paquete. Los hashes del manifiesto son un inventario de lo instalado; la comprobación de integridad del archivo descargado corresponde a npm y al lockfile. No se descargan binarios desde una URL mutable independiente. Ni node_modules, ni public/engine, ni dist se versionan. Vite copia los archivos públicos a dist; se sirven desde el mismo origen. No se empaqueta el cargador del motor como módulo ES.

La preparación de los seis archivos y la ejecución real de Full multihilo, Full de un hilo y Lite de reserva están verificadas en Chrome. Full tiene prioridad; cada sustitución se anuncia. Consulta [ENGINE.md](ENGINE.md) para controles, protocolo, límites, recursos y pruebas.

## Cabeceras y distribución estática

Vite dev y preview configuran COOP: same-origin y COEP: require-corp. vercel.json propone las mismas cabeceras para el build estático. En localhost/loopback el navegador permite un contexto seguro. Comprobar `crossOriginIsolated === true`, disponibilidad de SharedArrayBuffer y MIME application/wasm antes de integrar el motor multihilo. No se ha verificado Vercel en esta etapa.

Para distribución, servir junto a los binarios el código fuente correspondiente, licencias y avisos, con acceso claro desde la futura interfaz. THIRD_PARTY_NOTICES.md detalla los pendientes. El empaquetado completo de fuentes correspondiente continúa pendiente antes de una distribución pública.

## Publicación Vercel Hobby

Consulta [DEPLOYMENT.md](DEPLOYMENT.md): integración GitHub, npm ci, build estático dist, cabeceras, MIME y caché de motor con hash. `npm run release:source` exporta fuentes sin binarios a release/github-upload; `npm run deploy:verify -- URL_REAL` prueba el origen publicado con Full multihilo real. Publicado y probado en https://domina-ajedrez.vercel.app/ con Full multihilo real; el proyecto Vercel usa github-upload como Root Directory.

## Git

La creación de .git está bloqueada por permisos en este entorno. Desde una terminal local con permisos, después de resolver las dependencias y pasar las verificaciones:

```sh
git init
git add .
git diff --cached --check
git commit -m "feat: integrate real Stockfish 19 Full NNUE analysis"
```

No se ha configurado un remoto ni publicado nada. El cierre de etapa sigue pendiente; consultar PROGRESS.md.

## Documentación oficial revisada

- https://react.dev/learn
- https://www.typescriptlang.org/tsconfig/strict.html
- https://vite.dev/guide/
- https://github.com/lichess-org/chessground
- https://github.com/lichess-org/chessground/blob/master/package.json
- https://github.com/niklasf/chessops
- https://niklasf.github.io/chessops/interfaces/setup.Setup.html
- https://niklasf.github.io/chessops/classes/chess.Chess.html
- https://niklasf.github.io/chessops/enums/chess.IllegalSetup.html
- https://niklasf.github.io/chessops/modules/fen.html
- https://github.com/lichess-org/chessground/blob/master/src/config.ts
- https://github.com/lichess-org/chessground/blob/master/src/api.ts
- https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2
- https://raw.githubusercontent.com/nmrugg/stockfish.js/master/README.md
- https://vitest.dev/guide/
- https://playwright.dev/docs/intro
- https://eslint.org/docs/latest/use/configure/configuration-files
- https://prettier.io/docs/install
- https://vercel.com/docs/project-configuration

Consulta realizada el 2026-12-12. La comprobación de documentación no acredita que las dependencias estén instaladas o probadas.
