# Biblioteca local y recuperación

Abre **Biblioteca** en la cabecera. Escribe nombre y notas y usa **Guardar nueva posición**. **Actualizar posición guardada** modifica la entrada recuperada; **Guardar nueva posición** crea otro identificador. La biblioteca solo admite posiciones válidas. La sesión automática sí conserva el borrador incompleto del editor.

Cada registro tiene ID UUID, nombre, FEN completa, PGN regenerado cuando existe partida/historial, árbol UCI observado con cursor, fechas ISO de creación/modificación, notas como texto y evaluación opcional. La evaluación se guarda desde blancas, con tipo cp/mate, cota, FEN, nombre y versión del motor, profundidad y fecha. Solo se captura un resultado fresco de la posición actual. Recuperarla no lo convierte en un análisis activo: el detalle indica **Última evaluación guardada** y el motor queda sin cargar.

Selecciona una entrada para recuperar, editar nombre/notas, duplicar, eliminar con confirmación o descargar FEN/PGN. La búsqueda no distingue mayúsculas; se puede ordenar por creación o modificación, en ambos sentidos. Las fechas mostradas usan la configuración local del navegador. El PGN exporta las variantes observadas y conserva encabezados originales cuando se importaron. Para raíces distintas de la posición inicial añade SetUp/FEN. El resultado se exporta como `*` para no atribuir un desenlace a continuaciones exploratorias. Comentarios/NAG originales no se reproducen en el PGN regenerado; el texto PGN original se conserva dentro del historial JSON cuando está disponible.

## Copias de seguridad

**Exportar biblioteca JSON** genera `{ "version": 1, "positions": [...] }`. Los archivos se crean con Blob en el navegador. **Importar copia JSON** valida versión, estructura, fechas, IDs, todas las jugadas, FEN/cursor, PGN y evaluación antes de escribir. Una copia parcialmente incorrecta se rechaza completa, sin reemplazar entradas válidas.

Por defecto la copia se combina con los datos existentes. Los IDs coincidentes reciben un nuevo ID y el sufijo «(importada)». La opción **Reemplazar biblioteca al importar** sustituye toda la biblioteca solo después de validar el archivo; exporta una copia antes de usarla. Funciona también para recuperar una biblioteca dañada. **Exportar datos originales JSON** permite descargar el contenido sin interpretarlo, incluso si está corrupto, antes de intentar esa recuperación.

Límites preventivos: 8 MB por JSON, 1000 entradas y 10000 nodos de historial en total. No representan la cuota disponible: LocalStorage puede llenarse antes. Las escrituras solo actualizan la interfaz después de completarse. Se vuelve a leer la biblioteca antes de cada modificación y se escuchan eventos storage para otras pestañas; no es una base de datos transaccional entre pestañas concurrentes.

## Compartir

**Compartir posición** genera una URL con `#fen=` mediante URLSearchParams. Lleva exclusivamente FEN, no notas, nombres, PGN ni evaluación. El fragmento no forma parte de la petición HTTP. La posición se valida al abrir el enlace, también al cambiar el fragmento en una pestaña ya abierta. Enlaces inválidos no reemplazan el tablero actual. Un enlace FEN explícito tiene prioridad sobre la última sesión y no inventa jugadas anteriores.

## Sesión automática

La sesión se guarda por separado de la biblioteca aproximadamente cada 700 ms y al ocultar/salir de la página. Se recuperan modo, orientación, coordenadas, borrador del editor, árbol/cursor de análisis, nombre, notas, ID activo y evaluación de esa FEN. No se reanuda Stockfish ni una reproducción automáticamente; tampoco se restaura un diálogo transitorio de promoción ni la pila de deshacer del editor. Un cierre forzoso puede perder cambios aún no escritos.

Una sesión corrupta se informa y se conserva sin sobrescribir automáticamente; **Guardar sesión actual** permite reemplazarla expresamente con el espacio de trabajo actual. El bloqueo de almacenamiento y la cuota agotada muestran mensajes y no se declaran como guardados. No se borra LocalStorage de forma global.

**Los datos pertenecen a este origen, navegador y dispositivo. Se pueden perder al borrar los datos de navegación, en modo privado o por políticas del navegador. No hay sincronización ni copia en servidores. Exporta JSON con regularidad.** Localhost y Vercel mantienen bibliotecas distintas.

## Verificación y fuentes

Pruebas en src/tests/library.test.ts y src/tests/e2e/library.spec.ts: árbol/variantes, raíz FEN/SetUp negra, evaluaciones, enlaces seguros, sesiones incompletas, JSON válido/inválido/parcial, archivos descargados, CRUD, búsqueda/orden, restauración, cuota y corrupción. La evaluación de navegador procede de Stockfish Full real.

APIs oficiales revisadas: Chessops 0.15.2, pgn.makePgn/Node/ChildNode y código instalado src/pgn.ts: https://niklasf.github.io/chessops/modules/pgn.html . Web Storage y sus errores: https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API/Using_the_Web_Storage_API y https://html.spec.whatwg.org/dev/webstorage.html . Se usan las APIs nativas URL/URLSearchParams, Blob y descarga local. No se añaden dependencias, cuentas, backend ni cambios de licencias.
