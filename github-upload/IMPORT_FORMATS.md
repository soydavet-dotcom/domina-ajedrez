# Importar posiciones y partidas

Abre **Importar** en la cabecera. Pega texto y pulsa **Validar contenido**, selecciona archivos del dispositivo o suelta archivos en cualquier parte de la aplicación. Se admiten `.fen`, `.pgn` y `.txt` (también en mayúsculas); el formato se detecta por el contenido, no por la extensión.

Los archivos se leen como UTF-8, con o sin BOM. Se procesan con las API locales del navegador y Chessops; no se suben a servidores ni se envían a un motor remoto. El documento actual no cambia al seleccionar un archivo ni al validar texto. Revisa la vista previa y pulsa **Importar posición** para aplicarlo. La importación se puede deshacer desde el editor. No hay almacenamiento persistente de las partidas importadas en esta etapa.

## FEN

Se exigen los seis campos de ajedrez estándar: piezas, turno (`w` o `b`), derechos de enroque, casilla al paso, medias jugadas y número de jugada completa. No se completan campos ausentes ni se convierten contadores cero en uno.

```text
rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1
```

Para varias posiciones, escribe una FEN completa por línea. Se omiten líneas vacías y comentarios de línea completa que comiencen por `#` o `;`. No se admiten comentarios al final de una línea FEN. Un selector permite elegir la posición; una línea incorrecta se identifica y queda bloqueada, sin impedir seleccionar otra línea válida. No se importa automáticamente una selección parcial.

Se comprueba la estructura con Chessops, la legalidad disponible en `Chess.fromSetup` y la coherencia de metadatos del editor, incluyendo reyes, peones, enroques y captura al paso. Solo se admite ajedrez estándar, sin bolsillos de variantes ni derechos de Chess960. La validación no demuestra alcanzabilidad histórica desde el inicio de una partida.

## PGN

```pgn
[Event "Partida de ejemplo"]
[White "Blancas"]
[Black "Negras"]
[Result "*"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *
```

También se admite texto de jugadas sin etiquetas, como `1. d4 d5 *`. SAN usa nombres ingleses de piezas. Se aceptan comentarios, anotaciones NAG, enroques, promociones y variantes entre paréntesis. Chessops reconstruye y valida cada jugada, incluidas las variantes secundarias. Los comentarios y NAG se aceptan, pero no se muestran en el historial de esta etapa.

Para una posición inicial diferente:

```pgn
[SetUp "1"]
[FEN "4k3/8/8/8/8/8/8/4K3 b - - 0 23"]
[Result "*"]

23... Kf7 24. Kf2 *
```

- `SetUp "1"` exige una FEN completa y válida. `SetUp "0"` junto con FEN es un error.
- Si existe FEN y falta SetUp, se usa esa posición y se muestra una advertencia.
- Si falta marcador final, se advierte que se trata de una partida incompleta. Si hay etiqueta Result y marcador, deben coincidir.
- Un token desconocido, comentario/variante sin cerrar, variante vacía, etiqueta duplicada, número de jugada incompatible, posición inicial inválida o jugada ilegal impide importar esa partida. No se sustituye por su prefijo válido.
- Solo se admiten partidas de ajedrez estándar.

Para varias partidas, concaténalas con sus etiquetas, o separa partidas sin etiquetas mediante sus resultados. El selector muestra cada partida, incluidas las incorrectas. Puedes importar otra partida válida de un archivo parcialmente incorrecto de forma explícita.

La vista previa permite elegir cualquier posición, incluida la inicial y las variantes. Tras importar PGN, el modo Análisis muestra botones Inicio/Anterior/Siguiente/Final, el selector **Posición PGN** y las jugadas seleccionables. Anterior vuelve al padre; Siguiente sigue la primera continuación, y Final recorre esa continuación hasta el final. El selector y los botones de jugadas permiten entrar en variantes. Los números y el turno inicial se respetan, incluso cuando el PGN comienza con negras.

Cada posición navegada conserva su FEN completa y se puede llevar al modo Análisis. Si editas manualmente una posición, el historial indica que está modificada; elegir otra jugada vuelve a la partida importada. Stockfish continúa pendiente de integración: este sistema prepara las posiciones, no simula evaluaciones.

## Tablero ASCII

Ocho filas desde la fila **8** hasta la **1**; ocho columnas desde **a** hasta **h**. No se incluyen números de fila, letras de columna ni bordes. Se pueden separar las casillas con espacios.

| Letra blanca | Letra negra | Pieza         |
| ------------ | ----------- | ------------- |
| K            | k           | Rey           |
| Q            | q           | Dama          |
| R            | r           | Torre         |
| B            | b           | Alfil         |
| N            | n           | Caballo       |
| P            | p           | Peón          |
| .            | .           | Casilla vacía |

```text
rnbqkbnr
pppppppp
........
........
........
........
PPPPPPPP
RNBQKBNR
```

Si solo hay tablero, el importador solicita explícitamente **todos** los metadatos antes de habilitar la importación. No deduce derechos de enroque de la presencia de reyes y torres ni copia los datos de la posición actual.

Opcionalmente, añade después de las ocho filas:

```text
turn: w
castling: KQkq
ep: -
halfmoves: 0
fullmoves: 1
```

| Campo     | Valores                                                  |
| --------- | -------------------------------------------------------- |
| turn      | `w` para blancas o `b` para negras                       |
| castling  | Subconjunto ordenado de `KQkq`, o `-` si no hay derechos |
| ep        | Casilla de captura al paso de la fila 3 o 6, o `-`       |
| halfmoves | Entero no negativo                                       |
| fullmoves | Entero positivo                                          |

Los campos ausentes se piden en el formulario. Los valores presentes se muestran para revisión. Metadatos desconocidos, duplicados o incoherentes bloquean la entrada. Se permite un tablero ASCII por contenido y comentarios de línea completa que comiencen por `#`.

## Ejemplos y límites

Ejemplos descargables desde el importador y servidos por Vite en `/examples/`:

- `public/examples/positions.fen`: dos posiciones FEN.
- `public/examples/games.pgn`: dos partidas, con variante y SetUp/FEN.
- `public/examples/position.txt`: FEN en archivo de texto.
- `public/examples/game.txt`: PGN en archivo de texto.
- `public/examples/board.txt`: ASCII que solicita metadatos.
- `public/examples/board-with-metadata.txt`: ASCII con metadatos y espacios.

Límites para mantener el procesamiento local acotado: 1 MiB por texto/archivo, diez archivos y 5 MiB por selección, 200 líneas FEN, 100 partidas PGN, 5000 jugadas y 64 niveles de variantes por contenido. También se aplica el presupuesto del parser PGN de Chessops. Un exceso se informa y no modifica la posición actual. Las lecturas de archivos posteriores o cambios del texto invalidan resultados asíncronos anteriores.

## Verificación

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run test:e2e -- src/tests/e2e/import.spec.ts
```

Playwright usa Chromium instalado con `npx.cmd playwright install chromium`. También admite Chrome instalado mediante `$env:PLAYWRIGHT_CHANNEL = 'chrome'`. Las pruebas crean y cierran su propia instancia de Vite mediante su API en el puerto 4174, sin detener el servidor de desarrollo en 5173. Puedes elegir otro puerto libre mediante `$env:PLAYWRIGHT_PORT = '4175'`.

Fuentes oficiales revisadas y API instalada contrastada con Chessops 0.15.2:

- https://niklasf.github.io/chessops/modules/pgn.html
- https://niklasf.github.io/chessops/modules/san.html
- https://niklasf.github.io/chessops/modules/fen.html

El parser PGN tolerante de Chessops se complementa con cobertura léxica estricta. La aplicación detecta tokens omitibles y estructuras incompletas; todas las reglas y jugadas se siguen delegando a Chessops.
