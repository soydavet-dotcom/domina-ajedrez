# Auditoría QA — DÓMINA | AJEDREZ

Fecha: 13 de diciembre de 2026, America/Bogota. Alcance: código local; esta auditoría no publica cambios ni certifica la versión remota.

La preparación posterior de 1.0.0 repitió las 123 pruebas unitarias y 50 E2E, añadió auditoría del bundle/fuentes e identificador de versión y verificó Full en dist. Sus resultados y los bloqueos de publicación/tag se documentan en [RELEASE_REPORT.md](RELEASE_REPORT.md).

## Entorno y criterios

React 19.3.1, Chessground 10.5.0, Chessops 0.15.2, Stockfish.js 19.0.2, Vitest 5.1.2, Playwright 1.66.0 y axe-core 4.14.1. Se emplea el motor WASM real para las pruebas de navegador. Los dobles UCI de las pruebas unitarias permiten inyectar errores y mensajes fuera de orden; no se muestran como resultados reales del motor.

Se comprueba legalidad y propiedades de las soluciones. No se fija una centipuntuación ni una jugada arbitraria cuando existen alternativas equivalentes.

## Ejecuciones

| Comprobación                               | Resultado                                                                                                  |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `npm test`                                 | 123 pruebas aprobadas, 10 archivos; incluye unidades e integración de estado, persistencia y protocolo UCI |
| `npm run test:e2e` con Chrome              | 50/50 aprobadas, sin omitidas ni reintentos; 1,9 minutos                                                   |
| Rendimiento Chrome, configuración separada | 2 pruebas aprobadas con Full multihilo real                                                                |
| Accesibilidad automatizada                 | 15 análisis axe: cinco estados en escritorio, tablet y móvil; sin violaciones de las reglas ejecutadas     |
| `npm run build`                            | TypeScript y Vite aprobados; motor cargado como módulo diferido                                            |

ESLint y formato finales aprobados. También pasó `npm run deploy:verify -- http://127.0.0.1:4173/ --local` sobre dist: aislamiento, seis recursos JS/WASM, MIME/caché, Full multihilo real, mejor jugada legal, móvil, consola y liberación. No acredita una publicación remota.

La primera ejecución completa obtuvo 43/50: siete pruebas usaban un selector global de `role=status`, que pasó a ser ambiguo al incorporar anuncios accesibles al tablero. Se corrigieron los selectores para consultar exclusivamente la región «Estado de la posición». No se eliminaron los anuncios para hacer pasar las pruebas.

## Cobertura funcional

| Área           | Pruebas y comprobaciones                                                                                                                                                                                                                                      |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Editor         | Arrastrar las doce piezas, mover, reemplazar, eliminar, toque móvil con orientación invertida, vaciar/restaurar, deshacer/rehacer, turno, enroques, captura al paso, contadores y FEN; conservar datos al entrar en Análisis y bloquear posiciones inválidas  |
| Importación    | FEN individual/múltiple, entradas inválidas y parcialmente incorrectas; PGN múltiple, ramas y raíz SetUp/FEN; TXT y ASCII con metadatos explícitos; selector móvil y archivos soltados; rechazo antes de reemplazar y ausencia de envío del contenido por red |
| Reglas         | Jugadas legales e ilegales, destinos, capturas, ambos tipos de enroque, captura al paso, coronación/subcoronación y cancelación, jaque, mate, ahogado, material insuficiente, repetición y reclamaciones, navegación y creación de ramas                      |
| Historial      | FEN y SAN tras cada jugada; reconstrucción PGN; conservación de repeticiones conocidas; no atribuir repeticiones previas a una FEN aislada                                                                                                                    |
| UCI            | Handshake, opciones anunciadas y rangos, posición raíz más movimientos, límites de búsqueda, parada ordenada, espera de bestmove/readyok, reutilización, liberación, errores y reservas anunciadas                                                            |
| Panel          | Resultados progresivos, cp/mate y cotas, perspectiva blanca, MultiPV hasta cinco líneas, flecha legal, exploración, estadísticas y terminales sin recomendación inventada                                                                                     |
| Automatización | Debounce, cambios rápidos, descarte de resultados obsoletos, sesiones distintas incluso con FEN idéntica, jugar mejor movimiento y reproducción cancelable de PV                                                                                              |
| Biblioteca     | CRUD, notas, búsqueda/orden, exportaciones reales FEN/PGN/JSON, importación validada, cuota/bloqueo/corrupción, recuperación de sesión y borrador, URL compartida válida/inválida                                                                             |
| Interfaz       | Escritorio, tablet y móvil por emulación de viewport; ausencia de desbordamiento horizontal; editor utilizable durante carga; consola y excepciones inesperadas en recorridos de accesibilidad; teclado en tablero y diálogos                                 |

Archivos de referencia: `src/tests/*.test.ts`, `src/tests/e2e/*.spec.ts` y `src/tests/performance/performance.spec.ts`. Los casos de error de carga provocan fallos de red deliberados; no equivalen a exigir una consola vacía durante una inyección de errores.

## Stockfish real: posiciones de control

`qa-engine.spec.ts` ejecuta Full multihilo a profundidad 12. Comprueba cada movimiento PV mediante Chessops y tres primeras jugadas distintas para MultiPV en las posiciones de ventaja.

| Caso                 | FEN                                                         | Criterio                                                                                  |
| -------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Mate en uno, blancas | `7k/8/5KQ1/8/8/8/8/8 w - - 0 1`                             | La recomendación produce jaque mate                                                       |
| Mate en uno, negras  | `8/8/8/8/8/5kq1/8/7K b - - 0 1`                             | La recomendación produce jaque mate; signo desde blancas negativo                         |
| Mate en dos          | `7k/8/8/5KQ1/8/8/8/8 w - - 0 1`                             | No existe mate inmediato; tras la recomendación, cada respuesta legal permite mate en uno |
| Dama sin defensa     | `4k3/8/8/8/8/8/4q3/4R1K1 w - - 0 1`                         | La recomendación captura la dama y es legal                                               |
| Ventaja blanca       | `4k3/7p/8/8/8/8/P7/3QK3 w - - 0 1` y la misma con turno `b` | Evaluación blanca positiva con ambos turnos                                               |
| Ventaja negra        | `3qk3/7p/8/8/8/8/P7/4K3 w - - 0 1` y la misma con turno `b` | Evaluación blanca negativa con ambos turnos                                               |

La comprobación acotada de mate usa las reglas de Chessops únicamente como oráculo del test; no incorpora un motor alternativo a la aplicación.

Regresiones adicionales verifican la igualdad entre evaluación visible y barra con el turno contrario al bando aventajado. La matriz unitaria cubre cp y mate, signos positivos/negativos, ambos turnos y lowerbound/upperbound: al invertir perspectiva también se invierte el sentido de la cota.

La prueba de recomendación obsoleta importa una nueva raíz con la misma FEN y exige retirar líneas, evaluación y flecha anteriores y desactivar «Jugar mejor movimiento». Las pruebas UCI inyectan mensajes antiguos entre stop, bestmove y readyok para comprobar su descarte.

## Errores corregidos

1. Las cotas de evaluación podían mostrarse como igualdad. Ahora se representan con ≥/≤ y se comprueba su inversión al cambiar de perspectiva. Los escapes Unicode en el código evitan la corrupción de esos símbolos al editar desde PowerShell.
2. Cerrar Biblioteca no devolvía de forma fiable el foco al control de apertura. Se restaura el foco al cerrar o pulsar Escape; probado con teclado.
3. Algunos contenedores tenían nombres ARIA sin rol que los admitiese. Se añadieron roles de grupo y un rol de imagen con nombre para la barra de evaluación.
4. El tablero no ofrecía operación completa por teclado. Flechas recorren casillas, Inicio vuelve a a1, Enter/espacio selecciona o coloca, Suprimir elimina en Editor y Escape cancela. Las jugadas siguen pasando por Chessground y Chessops. Se probaron e2-e4 y edición reversible con teclado.
5. Cambiar Threads dentro del mismo runtime Emscripten podía conservar trabajadores antiguos. El servicio recrea el grupo al cambiar Threads y espera la terminación antes de cargar el siguiente. Mantiene reutilización entre posiciones y cambios que no requieren reconstruir hilos. La prueba CDP confirma cero trabajadores del motor después de liberar, incluso tras 2 → 4 → 2 hilos.
6. El verificador de despliegue aún esperaba que el Worker ejecutase directamente `stockfish-19.js`. Se actualizó para verificar el Worker controlador generado por Vite y su parámetro de motor Full del mismo origen y versión; la primera ejecución detectó esta aserción desactualizada después de cargar Full correctamente.

## Rendimiento y memoria

Full multihilo descarga 99.076.105 bytes de WASM (94,49 MiB); Full de un hilo, 99.169.054 bytes; Lite de un hilo, 1.845.971 bytes. No se descarga Lite junto con un Full que funciona. Los recursos versionados anuncian `public, max-age=31536000, immutable`, MIME WASM y aislamiento COOP/COEP. La aplicación permanece operable durante la descarga y permite cancelarla.

En Chrome 158, con red limitada por el test a 12 MiB/s y 15 ms de latencia, se observó progreso y una inicialización aproximada de 11,2 segundos. En una ventana de 500 ms hubo 31 frames y un intervalo máximo de 24,5 ms. Es una medición puntual de este equipo, no una garantía para móviles.

La suma de memoria privada de los procesos Chrome medidos fue aproximadamente 266 MiB antes, 852 MiB durante Full y 364 MiB después de liberar. Con cuatro hilos/Hash 128 llegó a 998 MiB; al reconstruir con dos hilos/Hash 32 quedó en 858 MiB. Incluye navegador y página: no representa RAM exclusiva de Stockfish. La memoria WASM inicial de 128 MiB y su máximo declarado de 2 GiB no describen el consumo físico total. No se reduce la fuerza ni se activa límite Elo.

La política de segundo plano se prueba con eventos/tiempo controlados: pausa, cancelación de carga, liberación después de 60 segundos y reanudación. No certifica el comportamiento de suspensión del sistema operativo móvil.

## Compatibilidad y límites pendientes

| Plataforma             | Evidencia y límite                                                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Chrome en Windows      | Navegador instalado 158.0.8127.109, automatización headless real; suite funcional y rendimiento                                                                                |
| Tablet/móvil           | Viewports 820×1180 y 390×844; pruebas táctiles y capturas Playwright. No son dispositivos físicos                                                                              |
| WebKit / Android / iOS | Hay pruebas de rendimiento previas con WebKit de Playwright y emulación Pixel/iPhone; no certifican Safari ni Android/iOS reales y no sustituyen repetir toda esta suite final |
| Edge                   | Instalado; lanzamiento automatizado falló en el entorno. Compatibilidad de aplicación pendiente de comprobar                                                                   |
| Firefox                | Instalado; lanzamiento automatizado falló por acceso al registro/contexto cerrado. Compatibilidad pendiente de comprobar                                                       |
| Safari real            | No disponible en este equipo Windows                                                                                                                                           |

Los análisis axe sin violaciones no constituyen certificación WCAG: quedan pendientes lector de pantalla real, revisión manual completa de contraste/zoom y dispositivos físicos. No se midieron temperatura ni batería.

Chessops valida los estados admitidos por sus reglas; no demuestra la alcanzabilidad histórica de cualquier FEN. Una FEN aislada no permite reconstruir repeticiones anteriores. El PGN regenerado conserva posiciones y variantes, pero no todos los comentarios/NAG originales; el texto original se conserva en las copias cuando existe. LocalStorage puede perderse al borrar datos del navegador.

No se creó un commit local: los metadatos `.git` están restringidos por permisos del entorno. Tampoco se publicaron los cambios de esta auditoría.

## Repetir las pruebas

En PowerShell, usar `npm.cmd` si la política bloquea `npm.ps1`:

```powershell
npm.cmd test
$env:PLAYWRIGHT_CHANNEL='chrome'
npm.cmd run test:e2e
npm.cmd run test:performance -- --project=chrome
npm.cmd run build
npm.cmd run lint
npm.cmd run format:check
npm.cmd run deploy:verify -- http://127.0.0.1:4173/ --local
```

Ejecutar build después de finalizar E2E: preparar nuevamente los archivos WASM mientras se usan puede provocar HMR o bloqueos de archivos y falsear el resultado. Los informes JSON y capturas generados son artefactos locales en `reports/` y `test-results/`; no se incluyen en el bundle público. La dependencia de auditoría axe es solo de desarrollo y su licencia MPL-2.0 se documenta en `THIRD_PARTY_NOTICES.md`.
