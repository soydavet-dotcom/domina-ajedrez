# Motor Stockfish

## Uso

Arranca con `npm.cmd run dev`, abre http://127.0.0.1:5173 y entra en **Análisis** desde una posición válida. Pulsa **Iniciar análisis del motor**. La primera carga de Full descarga aproximadamente 99 MB de WASM desde el mismo servidor de la aplicación. El cálculo ocurre localmente, en el Worker oficial, sin enviar posiciones a servicios externos.

Elige profundidad, tiempo en milisegundos o búsqueda infinita. Cambiar de posición, rama, límite o recursos reemplaza la búsqueda conservando el motor. **Detener motor** conserva el Worker y su memoria para reutilizarlos; **Liberar motor** envía stop/quit y termina el Worker. Volver a Editor detiene la búsqueda. Las posiciones terminales y las coronaciones pendientes no inician búsquedas nuevas.

El encabezado informa siempre la variante que se intenta cargar y, una vez inicializada, el nombre real anunciado por UCI. Los fallos y las sustituciones se explican en el panel:

1. **Stockfish 19 Full NNUE multihilo**: variante predeterminada si funcionan WebAssembly, crossOriginIsolated, SharedArrayBuffer y memoria WASM compartida.
2. **Stockfish 19 Full NNUE de un hilo**: si faltan esas capacidades o falla la carga/ejecución multihilo. Conserva la red Full.
3. **Stockfish 19 Lite de un hilo**: únicamente tras fallar ambas variantes Full. Aviso explícito de red reducida y menor fuerza. No se incluye ASM ni se simulan resultados si ninguna funciona.

Los hilos efectivos se muestran en pantalla. Se solicitan por defecto hasta cuatro, usando la mitad de los procesadores lógicos anunciados; los motores single usan uno. Hash comienza en 128 MiB, configurable entre 16 y 1024. Estas cifras no son una medición de RAM disponible. MultiPV comienza en tres líneas; usar una dedica más cálculo a la mejor continuación.

## Resultados e historial

Se procesan bestmove, ponder, depth, seldepth, score cp/mate, nodes, nps, multipv, pv, time y lowerbound/upperbound. La evaluación se presenta desde blancas; M indica mate y ≥/≤ indican cotas, no puntuaciones exactas. Las variantes y la respuesta ponder se convierten a SAN con Chessops. La búsqueda tiene un horizonte limitado: una recomendación no constituye una prueba de juego perfecto.

`enginePositionFromAnalysis` recorre los ancestros de la rama seleccionada. Envía `position startpos moves ...` si la raíz es la inicial estándar, o `position fen ... moves ...` para una raíz distinta. Los enroques internos rey-torre de Chessops se traducen a e1g1/e1c1/e8g8/e8c8. Una FEN aislada solo aporta esa raíz; no se inventan jugadas anteriores. Se conserva el historial observado para que Stockfish pueda reconocer repeticiones.

Todas las jugadas del historial y todas las PV/bestmove/ponder recibidas se validan con Chessops. Se ocultan resultados cuya solicitud no corresponde a la raíz, historial y posición seleccionados. No se aplican automáticamente jugadas del motor al tablero.

## Servicio y ciclo de vida

- `src/services/StockfishEngine.ts`: servicio independiente de React. API initialize, analyse, stop, isReady, newGame, setOption, quit, dispose, subscribe y getSnapshot.
- `src/features/engine/uci.ts`: parser UCI, comandos y adaptación del historial.
- `src/features/engine/types.ts`: solicitudes, respuestas y estados tipados.
- `src/hooks/useStockfishEngine.ts`: activación diferida, cambios de posición y limpieza al desmontar.
- `src/features/engine/EnginePanel.tsx`: controles y datos reales del motor.

Estados: idle → checking → loading → initializing → ready → analyzing → stopping → ready; error ante un fallo, disposed tras liberar. La recuperación intenta únicamente variantes aún no fallidas y siempre la anuncia. No se reintenta indefinidamente una variante averiada.

La inicialización espera uciok y readyok. Se consultan y validan las opciones anunciadas. Antes de una búsqueda nueva se envía stop y se espera el bestmove de la anterior y readyok; después se envían ucinewgame cuando cambia la partida, setoption, isready, position y go. Una generación identifica la solicitud vigente y descarta respuestas obsoletas. Los cambios rápidos pendientes se cancelan antes de enviar go. Hay timeout de carga/handshake y comandos; dispose cancela las solicitudes, aborta comprobaciones HTTP y libera listeners y Workers, permitiendo brevemente que el cargador oficial cierre sus pthreads.

## Archivos, cabeceras y reproducción

Se fija `stockfish@19.0.2` en package.json y package-lock.json. `scripts/prepare-engine.mjs`, ejecutado en postinstall/predev/prebuild, comprueba versión e integridad registrada por npm y copia JS/WASM sin modificar, además de Copying.txt. Incluye los pares stockfish-19, stockfish-19-single y stockfish-19-lite-single. Genera public/engine-manifest.json con tamaño y SHA-256, y una ruta con versión/hash incorporada al bundle para caché inmutable. Los dos WASM Full instalados miden 99.076.105 y 99.169.054 bytes; Lite single mide 1.845.971 bytes. Solo se descarga la variante utilizada, salvo que un fallo obligue a intentar otra.

Los binarios se sirven desde `/engine/19.0.2-HASH/`, respetando BASE_URL de Vite. JS y WASM deben ser hermanos con el mismo nombre base. Antes de crear el Worker se comprueban sus rutas mediante HEAD, estado HTTP y Content-Type JavaScript / application/wasm. Un HTML de fallback servido como WASM se rechaza explícitamente. Las redes de estos artefactos oficiales están incorporadas en WASM.

Vite dev/preview y vercel.json configuran:

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Se necesita HTTPS o loopback para aislamiento de origen. Comprobar las cabeceras efectivamente servidas al publicar; la configuración local no acredita un despliegue. Los seis artefactos se generan en public/engine/19.0.2-HASH y Vite los copia a dist. node_modules, public/engine y dist se excluyen de Git. No se usa CDN externo en runtime ni una API de análisis.

## Verificación

```powershell
npm.cmd test
$env:PLAYWRIGHT_CHANNEL='chrome'
npm.cmd run test:e2e -- src/tests/e2e/engine.spec.ts --workers=1
npm.cmd run lint
npm.cmd run format:check
npm.cmd run build
```

Las pruebas de navegador ejecutan los tres WASM reales, verifican legalidad con Chessops, mate en una, posición con historial y enroque, profundidad/tiempo/infinito, cancelación, reutilización, cierre, alternativa sin aislamiento, fallos de rutas/MIME y controles móviles. Las pruebas unitarias usan dobles solo para secuencias y errores del protocolo; ningún resultado del producto proviene de un doble. La emulación móvil usa Chrome de escritorio, no sustituye la verificación física en Safari/iOS/Android.

## Fuentes y licencias

Revisados el 2026-12-12: README instalado de stockfish 19.0.2, [Stockfish.js](https://github.com/nmrugg/stockfish.js), [publicación v19.0.2](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2) y [UCI y comandos oficiales](https://official-stockfish.github.io/docs/stockfish-wiki/UCI-Protocol-and-Stockfish-Commands.html). Se conservan el motor y sus recursos originales. Copying.txt se incluye junto a los binarios. Consultar THIRD_PARTY_NOTICES.md para las obligaciones de fuente correspondiente y los pendientes de empaquetado antes de distribuir públicamente.

El despliegue estático, el contraste de límites de Vercel/Cloudflare y la verificación de una URL pública se documentan en DEPLOYMENT.md. La prueba de publicación exige Full multihilo; no acepta Lite como solución de hosting.
