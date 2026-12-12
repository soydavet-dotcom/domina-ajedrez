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
