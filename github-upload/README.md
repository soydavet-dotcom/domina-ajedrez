# DÓMINA | AJEDREZ 1.0.0

Editor de posiciones y análisis de ajedrez en español, ejecutado localmente en el navegador con **Stockfish 19 Full NNUE**. Sin backend, cuentas de aplicación, API keys, telemetría ni servicios de pago. Software GPL-3.0-or-later, sin garantía: [LICENSE](LICENSE), [COPYRIGHT.md](COPYRIGHT.md) y [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## Funcionalidades y tecnologías

- Editor: doce piezas, mover/reemplazar/eliminar, vaciar/restaurar, deshacer/rehacer, orientación y metadatos. FEN automática y validación antes de analizar.
- Importación local de FEN, PGN, TXT y ASCII; texto, selector y archivos soltados; múltiples posiciones/partidas, SetUp/FEN y variantes. [Formatos y ejemplos](IMPORT_FORMATS.md).
- Análisis legal, coronación, jaque/mate/ahogado y tablas, SAN e historial con ramas. [Uso](ANALYSIS.md).
- Motor Full multihilo preferente, evaluación desde blancas, mates, MultiPV 1/2/3/5, flecha y estadísticas. Opciones UCI, perfiles, análisis automático cancelable y reproducción de PV. [Motor](ENGINE.md).
- Biblioteca LocalStorage, notas, copias JSON, exportación FEN/PGN, sesión recuperable y enlaces de posición. [Biblioteca](LIBRARY.md).

| Componente               | Versión fijada             |
| ------------------------ | -------------------------- |
| React / React DOM        | 19.3.1                     |
| TypeScript / Vite        | 6.0.3 / 8.4.2              |
| @lichess-org/chessground | 10.5.0                     |
| Chessops                 | 0.15.2                     |
| Stockfish.js de nmrugg   | 19.0.2, motor Stockfish 19 |
| Vitest / Playwright      | 5.1.2 / 1.66.0             |

Chessground representa el tablero marrón con piezas Cburnett; Chessops aplica las reglas. No se incluye un motor ni tablero propios ni logotipos de otras plataformas. La interfaz adapta el tablero arriba y controles debajo en móvil; admite operación por teclado.

## Instalación y desarrollo

Requiere **Node.js 24.x**, npm, tar y acceso a npm/GitHub y al servidor oficial de redes Stockfish durante instalación/build. package-lock.json fija las versiones e integridades.

```sh
npm ci
npm run dev
```

Abrir http://127.0.0.1:5173. En PowerShell que bloquee npm.ps1, usar `npm.cmd ci` y `npm.cmd run dev`; no hace falta cambiar la política de ejecución. postinstall prepara JS/WASM originales. No subir node_modules, dist ni binarios generados a Git.

El motor solo se descarga al pulsar **Iniciar análisis del motor**. Full WASM ocupa aproximadamente 94,5 MiB por variante; no se descarga Lite si Full funciona. El build obtiene también fuentes/redes para su distribución GPL; esas descargas no ocurren durante el uso normal del tablero.

Vite dev/preview configura COOP `same-origin` y COEP `require-corp`. Multihilo requiere WebAssembly, SharedArrayBuffer y crossOriginIsolated=true en contexto seguro. Loopback funciona sin configurar HTTPS; para teléfonos en la LAN se necesita un origen HTTPS accesible. HTTP sobre una IP local no habilita SharedArrayBuffer.

## Compilación de producción

```sh
npm run build
npm run release:verify
npm run preview
```

Abrir http://127.0.0.1:4173. El build comprueba tipos, prepara recursos/fuentes/licencias y genera dist. release:verify revisa versión, hashes, exclusión de herramientas de test y patrones comunes de secretos; no demuestra ausencia absoluta de credenciales.

Verificación con navegador y motor real:

```sh
npm run deploy:verify -- http://127.0.0.1:4175/ --local
```

El comando inicia su propio preview: no abrir otro servidor en ese puerto. Comprueba aislamiento, rutas, tamaños, MIME/caché, Full multihilo, jugada legal, móvil y errores de ejecución. Una comprobación local no certifica una publicación.

## Pruebas y GitHub Actions

```sh
npm run lint
npm run format:check
npm test
npx playwright install chromium
npm run test:e2e
npm run test:performance -- --project=chrome
```

Si Chrome está instalado, en PowerShell se puede usar `$env:PLAYWRIGHT_CHANNEL='chrome'`. La suite normal usa Chromium descargado si no se configura canal. Las pruebas de rendimiento Chrome requieren Chrome instalado. No ejecutar build mientras corren E2E: ambos preparan recursos del motor. Los transportes controlados se limitan a tests de errores UCI; el navegador ejecuta WASM real, incluidos mates y signos.

`.github/workflows/check.yml` verifica cada push/PR y permite ejecución manual: npm ci, unidades, lint/formato, E2E, build, revisión de distribución y Full real sobre dist. Permisos de solo lectura; no necesita secretos ni servicios de pago. [QA_REPORT.md](QA_REPORT.md) y [RELEASE_REPORT.md](RELEASE_REPORT.md) distinguen resultados locales, CI y dispositivos reales.

## Publicación gratuita en Vercel Hobby

1. Subir fuentes a un repositorio personal de GitHub, conservando package-lock.json y `.github/`. Excluir node_modules, release, dist y public/engine o public/sources generados.
2. En Vercel, importar el repositorio con cuenta personal y plan **Hobby**. No activar Pro ni añadir servicios.
3. Framework Vite, Node 24.x, instalación `npm ci --include=dev`, Build command `npm run build`, Output directory `dist`. vercel.json fija cabeceras, MIME y caché. No se requieren variables secretas.
4. El build genera JS/WASM, fuentes y redes desde versiones/hash fijados. Así no se sube el gran motor como fuentes al hosting.
5. Verificar la URL real: `npm run deploy:verify -- https://TU-URL-REAL/`. Exigir Full multihilo y crossOriginIsolated=true en equipos compatibles; no aceptar Lite como arreglo de hosting.

El alias existente es https://domina-ajedrez.vercel.app/ . Su presencia no demuestra que contenga 1.0.0: consultar RELEASE_REPORT.md. [DEPLOYMENT.md](DEPLOYMENT.md) conserva verificaciones históricas. La [documentación oficial de límites](https://vercel.com/docs/limits), revisada el 2026-12-13, limita a 100 MB las **fuentes subidas mediante CLI** en Hobby; no debe confundirse ese límite con el tamaño de salida del build. Se recomienda integración Git con generación durante build. Full y su red fuente más grande miden menos de 100 MB cada uno. Los recursos versionados del motor usan caché HTTP de un año.

## Actualizar Stockfish

1. Revisar release oficial de [Stockfish.js](https://github.com/nmrugg/stockfish.js), licencias y redes. Fijar una versión estable exacta y regenerar package-lock.json.
2. Actualizar versión/nombres en scripts/prepare-engine.mjs, referencias del servicio y pruebas. Registrar revisión completa, toolchain, URLs y hashes en sources.lock.json.
3. Adaptar scripts/rebuild-stockfish.sh y [SOURCE_CODE.md](SOURCE_CODE.md) al build oficial. No mezclar JS/WASM de versiones o variantes diferentes.
4. Ejecutar instalación limpia, todas las pruebas, build, release:verify y verificación pública. Comprobar opciones UCI, progreso, cancelación, mates, signos y MultiPV; repetir la revisión de licencias.

Los JS/WASM de esta versión se copian originales desde npm. Se proporcionan fuentes, redes y script de reconstrucción C++; **esa compilación no se ha ejecutado en este Windows sin Emscripten** ni se promete identidad byte por byte de una recompilación. Instrucciones completas en SOURCE_CODE.md.

## Modificar tablero y piezas

Los imports de Chessground están en `src/features/board/ChessBoard.tsx`: base, brown y cburnett del paquete. Conservar la base y elegir otros recursos abiertos compatibles con Chessground; revisar licencia/atribución antes de distribuir. Ajustar las clases `brown cburnett` de ese componente y los selectores de la paleta en `src/styles/global.css`. No cambiar las reglas para modificar apariencia ni dibujar piezas propias. Actualizar THIRD_PARTY_LICENSES.md y las fuentes publicadas de cualquier recurso nuevo.

## Limitaciones y datos locales

- Full consume mucha memoria/CPU y batería; ajustar Threads/Hash al dispositivo. Si falla, se anuncia Full de un hilo y, finalmente, Lite. Lite también puede elegirse explícitamente; nunca se presenta como Full ni se limita el Elo del motor.
- Android/iOS físicos, Safari real y lectores de pantalla completos pendientes; emulación móvil/WebKit no equivalen a esos dispositivos. Edge/Firefox tuvieron bloqueos de automatización del entorno.
- Validación no demuestra alcanzabilidad histórica. Una FEN aislada no contiene repeticiones previas. El PGN regenerado conserva jugadas/variantes, pero no todos los comentarios/NAG; las copias pueden conservar el texto original.
- LocalStorage pertenece a navegador/origen: borrar sus datos elimina biblioteca y sesión. Exportar JSON periódicamente; no hay sincronización.
- Primera carga y build requieren red. No hay service worker ni promesa de funcionamiento offline completo.
- Herramienta de estudio; no incorpora asistencia conectada a partidas competitivas de otras plataformas.

Las fuentes correspondientes y licencias se sirven en `/sources/index.html` junto a cada build. Las pruebas permanecen en el código abierto; no se importan como módulos de producción.
