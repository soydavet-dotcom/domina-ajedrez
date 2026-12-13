# Modo Análisis

Entra desde **Análisis** o **Analizar posición** con un borrador válido. El tablero acepta arrastre y selección por clic/toque. Solo mueve el bando al que corresponde jugar; al seleccionar una pieza se muestran sus destinos legales. Las reglas y la posición pertenecen a Chessops; Chessground recibe los destinos y representa el resultado.

## Jugadas e historial

- Movimientos, capturas, seguridad del rey, enroques y captura al paso se validan con Chessops. El enroque se realiza moviendo el rey hasta g1/c1 o g8/c8. Los derechos se pierden al mover el rey o la torre, o al capturar la torre correspondiente.
- Una coronación abre un selector de dama, torre, alfil o caballo. No se confirma una jugada ni se añade una entrada al historial hasta elegir. Cancelar o pulsar Escape restaura la posición anterior.
- Cada jugada produce SAN de Chessops, incluidos capturas, desambiguación, jaque y mate, y una FEN con piezas y metadatos completos. La casilla al paso se conserva después de cualquier avance doble válido, aunque no haya un capturador adyacente.
- **Anterior** vuelve al padre. **Siguiente** sigue la primera continuación. **Final** sigue esa continuación hasta su último nodo. **Inicio** regresa a la raíz del análisis, que puede ser una posición importada distinta del inicio estándar.
- Jugar desde un nodo anterior conserva sus continuaciones y añade una variante. Repetir una jugada existente vuelve a ese hijo sin duplicarlo. El selector y los botones SAN permiten elegir cualquier rama.
- Volver a Editor copia la posición actual con sus metadatos. Si se modifica el borrador y se vuelve a Análisis, comienza un árbol nuevo desde ese borrador. Si no se modifica, se conserva el árbol existente.

Los árboles PGN importados se reconstruyen con jugadas reales y conservan sus ancestros y ramas. Se pueden inspeccionar posiciones ya registradas incluso cuando su resultado detectado es tablas; las posiciones terminales no admiten nuevas jugadas en el tablero.

## Finales y tablas

Chessops detecta jaque, mate, ahogado y material insuficiente. Mate, ahogado y el material insuficiente reconocido bloquean nuevas jugadas.

La triple repetición y las 50 jugadas ofrecen reclamación, no un final automático. También se puede reclamar con una jugada anunciada válida; se registra la intención sin mover piezas ni cambiar la FEN. La quíntuple repetición y las 75 jugadas producen tablas automáticas. El mate de la última jugada tiene prioridad sobre las 75 jugadas. Los contadores de estas reglas se expresan internamente en medias jugadas: 100 y 150.

Las repeticiones usan `equalsIgnoreMoves` de Chessops: turno, piezas, derechos de enroque y posibilidad legal de capturar al paso. No basta con comparar solo el dibujo del tablero. Se recorren los ancestros de la rama actual; no se suman posiciones de otras variantes. Un PGN conserva el historial suministrado desde su raíz; una FEN aislada aporta una sola aparición inicial. Sus contadores no se convierten en posiciones anteriores inventadas.

El detector de material insuficiente es el de Chessops. No se promete un detector exhaustivo de todas las posiciones muertas por bloqueos especiales. No se implementan relojes, acuerdos entre jugadores ni resultados por abandono; este es un tablero de análisis local. Stockfish 19 Full NNUE está conectado mediante Worker UCI, con activación explícita y resultados reales; consulta ENGINE.md.

## Estado y sincronización

- `features/analysis/analysisState.ts`: nodos con snapshots `Chess` de Chessops, padres/hijos, SAN, identificador de jugada, reclamación y selección. Cada nueva jugada clona la posición; los ancestros permanecen intactos.
- `services/chessPosition.ts`: proyección a metadatos del editor y FEN sin truncar los contadores ni eliminar la casilla al paso. La comprobación de reglas usa los parsers de Chessops con contadores neutrales cuando hace falta; los contadores reales se verifican y conservan por separado.
- `features/board/ChessBoard.tsx`: modo libre en Editor y destinos de `chessgroundDests` en Análisis. El evento de jugada se vuelve a validar, bloquea temporalmente interacciones y sustituye toda la representación por el resultado de Chessops. No se usa el FEN temporal de Chessground como estado de análisis.
- `features/analysis/PromotionDialog.tsx`: selección explícita de coronación, también táctil y mediante teclado.
- `features/history/MoveHistory.tsx`: navegación y selección del árbol completo. La numeración respeta una raíz con negras y el número de jugada importado.

El identificador de movimiento utiliza la representación canónica interna de Chessops, incluida la del enroque. El adaptador de Stockfish convierte los enroques al UCI del modo estándar antes de enviarlos.

## Cómo probar

Recarga la app, entra a Análisis y juega e2–e4, d7–d5 y e4xd5. Retrocede, juega otra continuación y comprueba que ambas siguen en el historial. **Inicio** debe recuperar la FEN de raíz.

Para jugadas especiales, importa una de estas FEN y pulsa Analizar posición:

| Caso            | FEN                                    | Prueba                            |
| --------------- | -------------------------------------- | --------------------------------- |
| Enroques        | `r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1` | e1–g1 o e1–c1                     |
| Captura al paso | `4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2`    | e5–d6                             |
| Coronación      | `7k/P7/8/8/8/8/8/4K3 w - - 0 1`        | a7–a8, elegir pieza o cancelar    |
| Mate            | `7k/6Q1/6K1/8/8/8/8/8 b - - 0 1`       | Ver resultado y tablero bloqueado |
| Ahogado         | `7k/5Q2/6K1/8/8/8/8/8 b - - 0 1`       | Ver resultado de tablas           |

Pruebas automatizadas:

```powershell
npm.cmd test
$env:PLAYWRIGHT_CHANNEL = 'chrome'
npm.cmd run test:e2e -- --workers=1
npm.cmd run lint
npm.cmd run format:check
npm.cmd run build
```

Las pruebas cubren movimientos de las seis clases de piezas, clavadas, capturas, los cuatro enroques, pérdida de derechos, captura al paso de ambos colores, cuatro promociones, navegación, variantes, igualdad de posiciones, historial PGN/FEN, reclamaciones y terminales. Las de navegador verifican también los destinos, la ubicación real de rey/torre/piezas después de jugadas especiales y la subcoronación táctil.

## Fuentes oficiales revisadas

- Chessops 0.15.2, API y código instalado: https://niklasf.github.io/chessops/classes/chess.Chess.html
- Adaptador Chessground: https://niklasf.github.io/chessops/modules/compat.html
- Configuración de Chessground 10.5.0: https://github.com/lichess-org/chessground/blob/master/src/config.ts
- Reglas FIDE, artículos 5 y 9: https://handbook.fide.com/chapter/E012023

Revisión: 2026-12-12. Las reglas de ajedrez se delegan a Chessops; no se ha desarrollado un motor propio.

## Panel de análisis en vivo

El panel muestra la mejor jugada provisional desde la primera PV legal, evaluación desde blancas, profundidad, selectiva, posiciones por segundo, nodos y tiempo UCI. MultiPV permite 1, 2, 3 o 5 líneas; cada jugada SAN es un botón que incorpora su prefijo al árbol actual, conservando las ramas e historial. Se valida el prefijo completo antes de aplicarlo; una referencia FEN obsoleta no modifica el tablero.

La barra muestra la proporción visual blanca con una curva acotada (no representa una probabilidad de victoria). La etiqueta conserva los centipeones exactos recibidos, divididos entre 100. Al analizar negras se invierten signo y cotas: lowerbound pasa a upperbound y viceversa. M+N / M-N distinguen mates favorables a blancas/negras; no se convierten en peones. Terminales se resuelven con Chessops y el historial de análisis, sin pedir una mejor jugada al motor. Barra y flecha se ocultan/reinician al cambiar de posición o pasar al editor; la barra sigue la orientación del tablero.

Fuentes revisadas para esta etapa: API instalada Chessground 10.5.0 (src/api.ts y src/draw.ts: setAutoShapes/DrawShape), Chessops 0.15.2 (src/san.ts: makeSanAndPlay y legalidad), README oficial instalado Stockfish.js 19.0.2 (UCI mediante Worker), y terminología oficial https://official-stockfish.github.io/docs/stockfish-wiki/Terminology.html . La referencia gráfica usa las flechas SVG de Chessground, sin dibujar un tablero propio.

Para probar: npm.cmd run dev, entrar en Análisis, seleccionar Infinito y 5 líneas, iniciar motor, detenerlo y pulsar cualquier jugada de una PV. El historial permite volver al inicio y explorar otra rama. Capturas verificadas en test-results/analysis-panel-desktop.png y test-results/analysis-panel-mobile.png.

## Análisis automático y reproducción

La casilla Análisis automático se guarda con las preferencias. La carga sigue siendo diferida: pulsa Iniciar para armarlo; los movimientos válidos y la navegación reinician el análisis. Desmarcarlo detiene el motor y pasa a modo manual: cada posición requiere Iniciar. Detener pausa el seguimiento aunque la preferencia siga marcada, hasta volver a iniciar. La recarga tampoco arranca el motor automáticamente.

Cada contexto (partida/raíz, cursor, historial completo, modo, estado terminal y opciones efectivas) recibe un identificador UUID. Cada reinicio manual recibe otra sesión. La UI exige coincidencia de sesión, FEN y clave de historial antes de mostrar o ejecutar resultados; volver rápidamente a la misma FEN no recupera una búsqueda anterior. El servicio conserva además su contador de solicitudes UCI y omite errores de solicitudes reemplazadas.

En cuanto cambia el contexto se invalida y detiene la búsqueda anterior. Un temporizador cancelable de 200 ms espera a que termine la navegación; antes de iniciar, también espera stop/bestmove/isready/readyok. No se usa readyok como sustituto de bestmove: UCI puede responder readyok mientras todavía calcula. Si la inicialización o cancelación falla, se muestra el error vigente, sin fabricar resultados.

Jugar mejor movimiento valida la recomendación de la sesión actual y la aplica mediante Chessops, con guardas de FEN, cursor y raíz. Esto también admite promoción y enroque a través de los movimientos UCI existentes. Reproducir variante principal guarda una copia de la PV legal y avanza una jugada cada 900 ms, sin sustituirla por nuevas recomendaciones mientras se reproduce. Cada paso comprueba raíz, cursor, FEN y legalidad. Navegar, importar, cambiar de modo, mover manualmente, detener el motor o pulsar Detener reproducción cancela la secuencia. Una posición terminal también la detiene.

La prueba automática usa Full NNUE real con cuatro hilos: verifica comandos y respuestas UCI en orden, debounce de navegación, sesión/FEN vigente, jugada recomendada legal, modo manual, animación requestAnimationFrame y respuesta del control de orientación durante la búsqueda. La reproducción se compara con las posiciones resultantes de SAN legal y se cancela al navegar. Esto comprueba responsividad en Chrome del equipo de pruebas; no promete idéntica latencia en todo móvil.

Referencias revisadas: React 19.3.1, limpieza de efectos y temporizadores https://react.dev/reference/react/useEffect ; fuente UCI oficial Stockfish https://github.com/official-stockfish/Stockfish/blob/master/src/uci.cpp ; Chessops 0.15.2 y Chessground 10.5.0 conservan las APIs legales/SAN y flechas ya verificadas. Stockfish.js 19.0.2 continúa en Worker real, sin resultados simulados.
