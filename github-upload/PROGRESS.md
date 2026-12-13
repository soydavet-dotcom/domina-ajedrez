# Progreso de DÓMINA | AJEDREZ

## Etapa 14 - Preparación de versión 1.0.0

Fecha: 2026-12-13, America/Bogota. Versión fijada en package.json/lockfile y visible en interfaz. Publicación/tag pendientes de acceso; no se presenta como release remoto completado.

- Revisados AGENTS.md, progreso y QA_REPORT.md. Se conservaron funcionalidades reales verificadas; no se encontraron simulaciones de producto. Eliminados p.txt vacío y marcadores redundantes de carpetas implementadas. Las pruebas se conservan como fuente, pero el grafo de compilación impide importarlas, junto a Playwright/Vitest/axe, en el bundle de producción.
- README reescrito para uso, instalación limpia, desarrollo, pruebas, publicación Hobby, actualización de motor, recursos gráficos y límites. LICENSE GPLv3 íntegra conservada; COPYRIGHT.md, THIRD_PARTY_LICENSES.md y SOURCE_CODE.md completan avisos, fuentes y reconstrucción.
- sources.lock.json fija Stockfish.js 19.0.2 al commit 6ab3d63f7fe06d609b113f1caff2eac039542843, redes Full/Lite y hashes. El preparador de distribución publica fuentes C++/glue/build.js, redes, paquetes fuente exactos de ejecución y código de la aplicación junto al build. No se suben generados/node_modules a Git. Script de reconstrucción Emscripten 6.0.9 aportado; no ejecutado por ausencia del toolchain Windows.
- npm ci aprobado sobre exportación limpia (148 paquetes; auditoría npm sin vulnerabilidades conocidas). En el directorio habitual, un módulo nativo en uso impidió inicialmente la limpieza; se restauró instalación con npm install y se documenta el bloqueo del entorno. No se cambiaron permisos ni se detuvieron procesos desconocidos.
- 123 pruebas Vitest aprobadas; ESLint aprobado; 50 E2E Chrome aprobadas (sin omitidas/reintentos), incluyendo motor Full multihilo, mates y signos. Cuatro pruebas de accesibilidad/teclado repetidas tras ajuste final del foco del nuevo enlace de fuentes: aprobadas. Capturas escritorio/tablet/móvil siguen siendo emulación, no dispositivos físicos.
- GitHub Actions amplía checks a suite E2E completa, build, auditoría de distribución y Full real en preview; ejecución remota pendiente. version.json y verificador exigen la versión concreta y acceso a sus fuentes antes de aceptar una publicación.
- Build TypeScript/Vite y release:verify aprobados; diez archivos de fuentes/redes y seis JS/WASM con hashes correctos. Escaneo de 115 archivos de texto sin coincidencias con patrones de credenciales conocidos. Verificador de dist aprobado: application=1.0.0, fuentes accesibles, Full multihilo real y jugada legal, aislamiento, móvil, consola y liberación. No se afirma ausencia absoluta de secretos ni compilación C++ verificada.
- URL existente devuelve HTTP 200 y COOP/COEP, pero version.json 404: no contiene este build 1.0.0. Git init bloqueado en .git; sin commit/tag. La revisión automática rechazó elevar Chrome porque mostraba YouTube, por posible acceso a contenido ajeno; no se eludió el rechazo. RELEASE_REPORT.md contiene resultados y pasos de cierre.
- Verificación pública adicional en navegador aislado: versión anterior de domina-ajedrez.vercel.app carga Full multihilo con cuatro hilos, termina a profundidad 8 con tres PV y e4 legal desde la inicial; liberación visible. No certifica publicación de 1.0.0. Formato y verificador final local aprobados.

## Etapa 13 - Auditoría QA integral

Fecha: 2026-12-13, America/Bogota. Estado: cambios y verificaciones locales; no publicados.

- Aprobadas 123 pruebas Vitest (10 archivos) y 50 pruebas end-to-end Chrome, sin omitidas ni reintentos. Cobertura de editor, importación, reglas, navegación/variantes, biblioteca, sesiones, protocolo UCI y resultados reales. Build TypeScript/Vite aprobado.
- Nuevas pruebas reales Full multihilo: mates en uno con ambos colores, mate en dos comprobado contra todas las respuestas legales, captura de dama y ventaja material con ambos turnos. No se fuerza una jugada concreta entre alternativas equivalentes. Matriz de signos/cotas y regresiones de barra y recomendaciones obsoletas incluso con FEN idéntica y raíz nueva.
- Corregidos símbolos de cotas UCI, retorno de foco en Biblioteca y roles ARIA. Añadida operación del tablero por teclado usando Chessground/Chessops. Quince análisis axe en cinco estados y tres tamaños sin violaciones de las reglas ejecutadas; no equivalen a certificación WCAG. Capturas tablet/móvil revisadas.
- Cerrado el defecto de recursos detectado en la auditoría de rendimiento previa: reconstruir y esperar la liberación del grupo Emscripten al cambiar Threads evita conservar trabajadores antiguos. Dos pruebas Chrome de rendimiento aprobadas; CDP confirma cero trabajadores después de liberar. Full sigue siendo predeterminado, sin límite de fuerza.
- Los siete fallos de la primera suite completa eran selectores globales de status ambiguos después de añadir anuncios accesibles. Se acotaron a la región del estado ajedrecístico y se repitió la suite completa: 50/50.
- QA_REPORT.md recoge casos, FEN de control, tamaños, memoria medida, comandos y límites reales. axe-core solo es dependencia de desarrollo; avisos MPL-2.0 añadidos. Edge/Firefox no pudieron automatizarse en este entorno; Safari real y Android/iOS físicos pendientes. Las emulaciones no se presentan como dispositivos reales.
- ESLint y formato finales aprobados. Verificación local de dist aprobada con Full multihilo real, aislamiento, recursos/MIME/caché, jugada legal, móvil, consola y liberación. El verificador se adaptó al Worker controlador de Vite.
- Cierre Git impedido por la restricción de escritura de metadatos .git; no se declara commit ni se evade el permiso. Las verificaciones finales se registran en QA_REPORT.md.

## Etapa 12 - Auditoría de rendimiento

- Carga diferida del servicio y del motor; progreso oficial mediante MessageChannel, sin predescarga redundante de WASM. Recursos versionados con caché HTTP, MIME y aislamiento; variantes alternativas bajo demanda, sin descarga simultánea innecesaria.
- Notificaciones React agrupadas a 100 ms con resultados finales inmediatos, tablero memoizado y cancelación por sesión. Segundo plano pausa, cancela cargas y libera tras 60 segundos; reanuda solo cuando corresponde. Worker principal controla y termina también sus subtrabajadores.
- Chrome real comprobó descarga cancelable con editor utilizable, reutilización entre posiciones, variación segura de hilos/Hash y liberación. Las mediciones y límites están en QA_REPORT.md. WebKit/Pixel/iPhone se probaron anteriormente mediante emulación; la auditoría final completa se ejecutó en Chrome Windows.

## Etapa 11 - Biblioteca local, copias y sesión

- Biblioteca LocalStorage versionada, sin backend ni cuentas. Cada entrada conserva UUID, nombre, FEN validada, PGN cuando hay partida, árbol UCI completo/cursor/variantes y reclamaciones, creación/modificación ISO, notas y última evaluación disponible desde blancas con tipo/cota, motor/versión, profundidad y fecha. Las evaluaciones restauradas se etiquetan como guardadas; no se presentan como motor activo.
- Guardar nueva/actualizar, recuperar, renombrar y editar notas, duplicar con nuevo ID, eliminar con confirmación, búsqueda por nombre y orden por creación/modificación en ambos sentidos. Exportaciones reales FEN/PGN/JSON mediante Blob local; PGN regenerado con Chessops, SetUp/FEN y ramas, con Result=* para análisis exploratorio. Texto original PGN preservado en JSON cuando existe; comentarios/NAG no se exportan en el PGN regenerado.
- Copia JSON validada íntegramente antes de escribir: versión, IDs/fechas/cotas, FEN, raíz/cursor, todas las jugadas y coherencia PGN/evaluación. Importación por combinación sin sobrescribir IDs existentes o reemplazo explícito. Recuperación desde copia válida incluso sobre biblioteca corrupta; exportación de datos originales sin interpretar disponible. Cuota/bloqueo no se declaran como guardados ni modifican la lista de forma optimista. Límites preventivos documentados en LIBRARY.md.
- Compartir posición genera fragmento #fen= con URLSearchParams, sin notas/historial y sin enviar FEN al servidor. Apertura inicial y hashchange reconstruyen solo la posición validada. FEN compartida explícita tiene prioridad sobre la sesión. Enlace inválido no reemplaza el tablero actual.
- Sesión independiente auto guardada cada 700 ms y al ocultar/salir; restaura editor incluso incompleto, modo, orientación/coordenadas, árbol/cursor, metadatos y evaluación de esa FEN. No reinicia motor/reproducción ni inventa historial de una FEN. Una sesión corrupta se informa y no se sobrescribe automáticamente; guardado explícito permite recuperarla. Advertencia visible sobre pérdida de datos al borrar navegación; bibliotecas distintas por navegador/origen/dispositivo.
- Verificación aprobada: 120 pruebas unitarias en 10 archivos; suite completa de 42 pruebas Playwright Chrome, incluidas evaluaciones Full reales, CRUD, downloads, búsqueda/orden, JSON parcial/incorrecto, seguridad del FEN compartido, recuperación de historial/notas y borrador, cuota y corrupción. Tras ajustar estilos de cabecera se repitieron las 8 pruebas de biblioteca/layout y build. TypeScript/Vite, ESLint y formato aprobados. Captura móvil de biblioteca inspeccionada.
- Incidencias corregidas: hashchange sin recarga inicialmente no aplicaba enlaces nuevos; ahora usa la misma validación y conserva estado ante error. Al restaurar sesión, la prueba de configuración se adaptó al modo Análisis recuperado. Una prueba PGN comparaba espaciado literal: ahora verifica sintaxis normalizada y parseo real. La ejecución inicial con diez procesos agotó tiempos de cierre de dos contextos (sin fallo de sus aserciones); se limita Playwright a dos procesos para no abrir varios pools Full de gran memoria a la vez. Suite posterior completa aprobada. Advertencias npm http-proxy proceden del entorno; no impiden los checks.
- Documentación: LIBRARY.md y README.md, fuentes oficiales Chessops/Web Storage registradas. Sin dependencias nuevas ni cambios de licencia. Cambios locales, no publicados; intento de commit local bloqueado por permisos de .git.

## Etapa 10 - Análisis automático por sesiones

- Casilla persistida Análisis automático, inicio diferido, pausa con Detener y modo manual al desactivarla. Cada posición/historial/configuración/reinicio obtiene sesión propia; frescura exige sesión, FEN y partida/historial. Las recomendaciones obsoletas se retiran inmediatamente, incluso al volver a una posición ya vista.
- Debounce cancelable de 200 ms; la búsqueda anterior se invalida y se detiene sin esperar el debounce. Se respeta stop → bestmove → isready/readyok antes de position y go nuevos. Contador UCI existente reforzado con sessionId de UI; errores de solicitudes reemplazadas no se publican desde el catch del servicio.
- Jugar mejor movimiento ejecuta únicamente una recomendación legal vigente. Guardas del reducer por raíz/cursor/FEN impiden acciones provenientes de otro contexto aunque coincida la FEN.
- Hook modular de reproducción: copia una PV legal y avanza cada 900 ms, comprobando cada paso. Navegación, importación, movimiento manual, cambio de modo y botones de parada cancelan la secuencia; terminales también. No se mezcla con recomendaciones nuevas de posiciones intermedias.
- Aprobado: 114 pruebas unitarias, 38 pruebas Playwright Chrome, build TypeScript/Vite, ESLint y formato. Pruebas reales Full con cuatro hilos verifican orden UCI, navegación rápida que solo emite la posición final, actualización de sesión/FEN, legalidad de mejor jugada, modo manual, reproducción SAN y cancelación. requestAnimationFrame y el giro del tablero responden durante go infinite multihilo. No equivale a medir rendimiento/temperatura de todo dispositivo físico.
- Incidencias durante verificación corregidas: la prueba PGN intentaba pulsar Inicio cuando ya estaba seleccionado; se eliminó esa acción. Una ejecución se interrumpió al coincidir con regeneración de WASM durante build (EBUSY/HMR); las pruebas finales se ejecutaron sin regeneración concurrente y pasaron. No se presentan ejecuciones interrumpidas como aprobadas.
- ANALYSIS.md actualizado con uso, sesiones y fuentes oficiales React/UCI; no hay dependencias ni cambios de licencias. Etapa local, no publicada. Commit local impedido por permisos de .git, sin eludir la restricción.

## Etapa 9 - Configuración avanzada de Stockfish

- Panel modular AdvancedSettings con perfiles RÁPIDO (1000 ms/1 PV), NORMAL inicial (5000 ms/1 PV), PROFUNDO (30000 ms/1 PV) y MÁXIMA POTENCIA (infinito/1 PV). Profundidad/tiempo personalizados, MultiPV, hilos y Hash editables. Máxima potencia conserva los recursos elegidos; no fuerza toda la memoria/CPU disponible.
- Inicialización moderada según hardwareConcurrency y presupuesto Hash preventivo según deviceMemory/móvil. Advertencias móviles de batería, temperatura, memoria y rendimiento. La memoria libre/temperatura no se pueden garantizar ni medir desde esta implementación.
- Opciones UCI anunciadas consultadas después de uciok; controles ajustados a sus rangos y presupuesto. Servicio normaliza valores fuera de rango con aviso, envía Threads antes de Hash, fuerza Skill Level al máximo anunciado y UCI_LimitStrength=false si existen; no envía UCI_Elo. Opciones aplicadas visibles después de readyok.
- Selección explícita Full/Lite: Full predeterminado y multihilo preferido; Lite usa un hilo y anuncia red reducida. Cambiar familia libera el motor y requiere iniciar de nuevo. Los avisos distinguen elección explícita y alternativa por fallo.
- Preferencias validadas en LocalStorage, conservadas entre recargas sin arranque automático. Datos inválidos/budgets de otro dispositivo se normalizan; almacenamiento bloqueado muestra aviso y mantiene uso en memoria. Sin dependencias nuevas.
- Verificaciones aprobadas: 112 pruebas Vitest (9 archivos), 36 Playwright en Chrome, TypeScript/Vite build, ESLint y formato. Nuevas pruebas capturan comandos del Worker real Full y Lite para hilos/Hash/MultiPV, profundidad, los cuatro perfiles y fuerza sin límite de Elo, además de persistencia y móvil. Los perfiles de 5/30 s se detienen anticipadamente tras comprobar su comando UCI; no se declara medición de duración completa de 30 s. Los dos tests nuevos se repitieron tras corregir el aviso de Lite y los estilos.
- ENGINE.md documenta decisiones, presupuestos, fuentes oficiales y cómo probar. Capturas test-results/engine-settings-desktop.png y engine-settings-mobile.png inspeccionadas; emulación móvil Chrome, no prueba física de temperatura o autonomía.
- Cambios locales, no publicados. Commit local bloqueado por permiso de escritura de .git; no se elude ni se declara creado.

## Etapa 8 - Panel de análisis progresivo

- Implementado: estadísticas UCI en vivo, mejor jugada provisional y final, evaluación siempre desde blancas (incluidas cotas invertidas), mates separados de centipeones, selector MultiPV 1/2/3/5, SAN interactiva por jugada y profundidad individual.
- Barra vertical real junto al tablero, orientable, y flecha oficial de Chessground para la mejor jugada legal. Los enroques indican la casilla final del rey. Editor/sin resultados no muestran evaluación inventada.
- Explorar una PV valida el prefijo completo y crea/reutiliza ramas en el árbol Chessops sin perder el historial. Las búsquedas conservan aislamiento por FEN, partida e historial en el servicio existente; los terminales y promociones no reutilizan evaluaciones o flechas antiguas.
- Validado: 107 pruebas Vitest (8 archivos), 34 pruebas Playwright en Chrome (incluido Full NNUE real), build TypeScript/Vite y ESLint. Las nuevas pruebas verifican progresión mientras analiza, cinco líneas, selector exacto, exploración, desaparición de resultados obsoletos, flecha, escritorio/móvil y terminales sin mejor jugada. Capturas inspeccionadas visualmente: test-results/analysis-panel-desktop.png y analysis-panel-mobile.png.
- Fuentes/versiones y uso documentados en ANALYSIS.md. Sin dependencias nuevas ni cambios de licencia. Cambios locales; esta etapa no se ha publicado en Vercel.
- Commit local bloqueado: git status indica que no existe repositorio local y git init devuelve Permission denied en .git; no se evade la restricción. No se declara creado un commit local.

## Etapa 7 - Publicación Vercel Hobby verificada

Fecha local: 2026-12-12 (America/Bogota). Aplicación publicada y comprobada en https://domina-ajedrez.vercel.app/ . Verificación de navegador real; Playwright remoto bloqueado por DNS del ejecutor, según detalle siguiente.

### Cierre final del despliegue

- Commit remoto final confirmado: e435a5bb8f13c67c79f8b7dc7cb35f2f76f56772 (documentación, formato y favicon vacío).
- Despliegue automático 4X2yPq1GTmTz8zHDryFR6Zt59gus: Ready, Production, Current, 17 segundos. Alias público https://domina-ajedrez.vercel.app/ abierto nuevamente y editor visible después de publicar.
- Los archivos de formato .gitattributes, .prettierignore y .prettierrc.json quedaron sincronizados. El commit local sigue bloqueado por permisos de .git; no se declara realizado.

### Completado

- vercel.json: framework Vite, installCommand npm ci --include=dev, buildCommand npm run build, outputDirectory dist, COOP/COEP y nosniff. Node 24.x fijado en package.json/lockfile y .nvmrc.
- Stockfish Full se prepara durante postinstall/prebuild desde npm bloqueado. Rutas engine/19.0.2-HASH con hash del contenido/metadatos e integridad npm, bundle actualizado automáticamente y caché inmutable de un año. Manifiesto fuera de la ruta inmutable y HTML con revalidación; MIME JS/WASM explícitos y CORP same-origin.
- .gitignore/.vercelignore excluyen node_modules, dist, binarios generados, configuración de motor generada y release. Se limpian exclusivamente artefactos públicos regenerables del motor antes de copiarlos.
- Workflow CI preparado localmente, sin sincronizar aún en la raíz del repositorio remoto. Sin secretos ni deploy tokens: npm ci, unitarias, lint, formato, build y prueba de Full real sobre preview. La publicación se delega a la integración nativa GitHub/Vercel.
- deploy:verify exige un origen real, COOP/COEP, crossOriginIsolated, SAB/memoria compartida, manifiesto, seis rutas/MIME/caché/tamaños y búsqueda Full multihilo con mejor jugada legal según Chessops. Lite no permite aprobar una publicación. Capturas y reporte distinguen local (published false) de HTTPS remoto.
- release:source prepara 92 archivos, unos 470 KB, en release/github-upload para subir fuentes preservando directorios, sin p.txt, credenciales, WASM, node_modules o .git.
- DEPLOYMENT.md documenta los pasos exactos, límites consultados y alternativa condicional Cloudflare Pages: máximo 25 MiB, compilación oficial split=6 que incorpora el número de partes en el cargador; no basta dividir el WASM monolítico manualmente. No se implementa todavía esa alternativa porque no existe rechazo real de Vercel.
- Repositorio público creado mediante la sesión del usuario: https://github.com/soydavet-dotcom/domina-ajedrez . Primer commit remoto confirmado: 1aa39846b7bf8ebff73333fed8f6c8e28d7e9f4e, con las fuentes dentro de github-upload. La carpeta del proyecto para Vercel será github-upload. El arrastre omitió archivos con punto; se enviaron por separado .gitignore, .vercelignore y .nvmrc en otro commit remoto. Los demás archivos de formato se sincronizan en el cierre; el workflow CI remoto queda pendiente (la integración nativa GitHub/Vercel ya está activa).

### Verificación local aprobada

- 104 pruebas unitarias, siete archivos; 31 pruebas Playwright en Chrome, incluidas las tres variantes WASM reales con rutas nuevas y regresiones de editor/importación/análisis/móvil.
- npm run build, lint y format:check aprobados. deploy:verify sobre dist servido mediante vite preview aprobado: Full multihilo real, aislamiento y MIME/caché de los seis artefactos.
- Consulta oficial de Vercel: el límite 100 MB de Static file uploads se describe como subida de fuentes por CLI. Se prefiere GitHub/build remoto; no se interpreta como garantía de aceptación del WASM generado. Full MT 99.076.105 bytes y Full single 99.169.054 bytes; seis JS/WASM 200.181.206 bytes. No se cambia a Lite para evitar límites de publicación.

### Publicación y comprobación real

- Proyecto domina-ajedrez en el equipo personal DaveT, plan Hobby confirmado en la interfaz. Root Directory github-upload; Vite, npm ci --include=dev, npm run build y dist detectados desde vercel.json. No se contrataron servicios ni pruebas Pro.
- Despliegue inicial dpl_9hrgmYk5b9xRJU8vUboVf4m9LCas: estado Ready, duración 16 s; fuente main, commit 7747bf. Los logs confirman 145 paquetes instalados en 7 s, preparación de los seis archivos Stockfish, TypeScript/Vite exitosos y Deployment completed. Los cuatro avisos son de npm sobre cache-dir proporcionado por la infraestructura; no impidieron el build.
- URL de producción obtenida de Vercel y abierta: https://domina-ajedrez.vercel.app/ . Chrome ejecutó Stockfish 19 WASM Multithreaded, cuatro hilos, profundidad 8 y tres líneas. Mejor jugada real 1. e4, ponder e5, evaluación +0.32 y 42.770 nodos desde la FEN inicial. Las líneas y bestmove pasan la validación Chessops del servicio antes de mostrarse.
- DevTools Application > Frames > top confirma Secure context Yes, Cross-origin isolated Yes, SharedArrayBuffers available/transferable, COEP require-corp y política COOP efectiva same-origin-plus-coep. La respuesta HTTP del motor muestra COOP same-origin, COEP require-corp y CORP same-origin.
- DevTools Network: HEAD de stockfish-19.wasm en engine/19.0.2-0046cba7ca20b817 devuelve 200, Content-Type application/wasm, Cache-Control public,max-age=31536000,immutable y X-Vercel-Cache HIT, con Brotli. JS devuelve 200 desde caché de disco, text/javascript; charset=utf-8 y la misma caché inmutable.
- Liberar motor vuelve a Motor sin cargar. Una segunda descarga bajo el preset Slow 4G preexistente de DevTools agotó el timeout y anunció Full single; no fue una sustitución por hosting. Se cerraron las herramientas y se recargó la aplicación para dejarla en Editor, descargando el motor solo al activarlo. No se utilizó Lite para aprobar publicación.
- deploy:verify contra el origen público no pudo navegar desde el proceso de pruebas: net::ERR_NAME_NOT_RESOLVED. Por eso el informe automático no se presenta como aprobado. Las comprobaciones anteriores se hicieron en el Chrome del usuario que sí alcanza el dominio, mediante UI de aplicación y paneles estándar de DevTools, sin eludir advertencias de seguridad de consola.
- Se observó un favicon.ico 404, corregido indicando un favicon data vacío en index.html, sin inventar un recurso gráfico. Una extensión del navegador también intentó cargar CSS externo bloqueado por COEP; no pertenece al código de la app y no se relajó la política para permitirlo.

### Bloqueos y pendientes

- git init sigue devolviendo Permission denied al crear .git. No se ha creado commit local ni se elude la restricción. Los commits remotos de GitHub sí están confirmados; no sustituyen un commit local inexistente.
- La instalación aislada local no se pudo completar por caché incompleta y DNS restringido. La instalación limpia sí está comprobada en el build remoto de Vercel descrito arriba.
- GitHub App de Vercel autorizada por el usuario solo para domina-ajedrez. Integración y publicación completadas. Pendiente sincronizar el workflow CI en la raíz remota, auditoría transitiva y pruebas en dispositivos físicos.
- Pendientes históricos de distribución: archivo de fuentes correspondientes/redes y auditoría transitiva documentados en THIRD_PARTY_NOTICES.md. No se afirma haber reconstruido el motor.

---

## Etapa 6 - Stockfish 19 Full NNUE real

Fecha: 2026-12-12. Implementación terminada; verificaciones finales registradas a continuación. Commit local bloqueado por permisos de .git.

### Cierre final del despliegue

- Commit remoto final confirmado: e435a5bb8f13c67c79f8b7dc7cb35f2f76f56772 (documentación, formato y favicon vacío).
- Despliegue automático 4X2yPq1GTmTz8zHDryFR6Zt59gus: Ready, Production, Current, 17 segundos. Alias público https://domina-ajedrez.vercel.app/ abierto nuevamente y editor visible después de publicar.
- Los archivos de formato .gitattributes, .prettierignore y .prettierrc.json quedaron sincronizados. El commit local sigue bloqueado por permisos de .git; no se declara realizado.

### Completado

- Servicio StockfishEngine independiente de React y Worker clásico oficial de nmrugg/stockfish.js, paquete fijado a 19.0.2. No se ha desarrollado un motor propio ni se simulan evaluaciones.
- Prioridad Full multihilo, Full de un hilo y, solo tras fallar ambas, Lite de un hilo. Variante, nombre real, hilos y avisos visibles; la reserva Lite se admite por la instrucción explícita de esta etapa. Comprobación de WebAssembly, crossOriginIsolated, SharedArrayBuffer y memoria compartida.
- Protocolo uci/uciok, isready/readyok, ucinewgame, setoption con validación de opciones anunciadas, position fen/startpos moves, go depth/movetime/infinite, stop y quit. Máquina de estados, timeouts, cola serial, generación vigente, descarte de solicitudes pendientes y barrera bestmove/readyok antes de una búsqueda nueva.
- Parser de bestmove, ponder, depth, seldepth, score cp/mate, nodes, nps, multipv, pv, time, lowerbound y upperbound. Todas las PV y respuestas se validan con Chessops. Evaluación desde blancas y cotas explícitas; líneas convertidas a SAN.
- El historial enviado conserva la raíz y los ancestros observados de la rama. Conversión del enroque interno rey-torre a UCI estándar. Una FEN aislada no añade historia anterior. Los resultados se vinculan a partida, historial y posición para evitar datos obsoletos.
- Carga diferida al pulsar Iniciar análisis del motor, reutilización al mover/navegar, detención al volver a Editor, controles de profundidad/tiempo/infinito, MultiPV, hilos y Hash. Liberación explícita y al desmontar, con stop/quit y terminación del Worker/pthreads.
- Preparador reproducible de los seis JS/WASM, Copying.txt y manifiesto SHA-256, sin binarios/node_modules en Git. Comprobación HTTP HEAD de rutas y MIME antes de ejecutar. COOP/COEP en Vite dev/preview y configuración Vercel.
- Documentación ENGINE.md, README, ANALYSIS, arquitectura y avisos de licencias actualizados. Se conserva la advertencia precisa de que empaquetar fuentes correspondientes y auditar transitivas sigue pendiente antes de distribución pública.

### Verificación

- npm.cmd test: 101 pruebas unitarias, seis archivos, aprobadas. Parser, comandos, historial/enroques, puntuaciones/cotas, inicialización única, opciones, cancelación pendiente, secuencia stop/bestmove/readyok, respuestas ilegales, timeout y recuperación tras error de ejecución.
- Suite Playwright completa: 31 pruebas aprobadas en Chrome, incluida la regresión de editor/importación/tablero legal y diseño adaptable. Seis pruebas de motor ejecutan WASM real, sin sustituir la búsqueda por dobles.
- Full multihilo, Full single y Lite single realmente inicializados y analizados; bestmove y ponder legales, mate en una confirmado por Chessops, historia con enroque, búsquedas depth/movetime/infinite y stop/quit. Alternativas forzadas mediante fallos de rutas, con avisos comprobados.
- Sin cabeceras de aislamiento, se conserva Full single; con MIME WASM text/html se rechazan las tres variantes sin producir resultados. Interfaz: carga diferida, nombre Full multihilo visible, estadísticas reales, jugada nueva, mismo Worker reutilizado, Liberar motor y ausencia de desbordamiento a 390px. Captura móvil revisada visualmente.
- ESLint y compilación TypeScript/Vite aprobados. format:check final aprobado tras corregir el formato de la prueba nueva. Tras los últimos ajustes CSS se repiten las seis pruebas de motor: todas aprobadas.
- Build de producción servido con vite preview: aislamiento, SharedArrayBuffer, HEAD/MIME de JS y WASM, Full NNUE multihilo y bestmove real comprobados. Capturas de escritorio y móvil; sin desbordamiento tras el reajuste de Chessground. La prueba móvil espera ResizeObserver para no leer el tamaño del frame anterior inmediatamente después de cambiar el viewport.
- git init vuelve a fallar con Permission denied al crear .git. No se creó un commit ni se intentó eludir la restricción. Mensaje previsto: feat: integrate real Stockfish 19 Full NNUE analysis.

### Límites y siguientes etapas

- Verificado en Chrome de Windows y emulación adaptable. Safari, Firefox y dispositivos físicos siguen pendientes; falta prueba de despliegue real en Vercel. No se afirma compatibilidad universal ni rendimiento medido en móviles.
- Full requiere una descarga de aproximadamente 99 MB por variante y memoria adicional para red, Hash y hilos; el navegador puede fallar por falta de recursos. Los errores se muestran y se intenta la siguiente variante elegible.
- El estado de carga es real pero no muestra porcentajes de descarga inventados. No se implementan tablebases externas, asistencia competitiva ni análisis remoto.
- La barra vertical sigue reservada; las evaluaciones reales se muestran en el panel. Pendientes de distribución: fuentes exactas y redes archivadas, reconstrucción del motor, auditoría de licencias transitivas y publicación GPL con fuentes correspondientes.

### Cómo probar

Ejecutar npm.cmd run dev y abrir http://127.0.0.1:5173. Entrar en Análisis y pulsar Iniciar análisis del motor. Verificar Full NNUE multihilo, elegir un límite, mover o navegar y consultar SAN/evaluación. Detener conserva el motor; Liberar motor devuelve a carga diferida. Consultar ENGINE.md para el protocolo, ejemplos y comandos de pruebas.

---

## Etapa 5 — Tablero de Análisis con reglas e historial

Fecha: 2026-12-12. Estado: implementación y verificaciones completas; registro Git bloqueado por permisos de .git.

### Cierre final del despliegue

- Commit remoto final confirmado: e435a5bb8f13c67c79f8b7dc7cb35f2f76f56772 (documentación, formato y favicon vacío).
- Despliegue automático 4X2yPq1GTmTz8zHDryFR6Zt59gus: Ready, Production, Current, 17 segundos. Alias público https://domina-ajedrez.vercel.app/ abierto nuevamente y editor visible después de publicar.
- Los archivos de formato .gitattributes, .prettierignore y .prettierrc.json quedaron sincronizados. El commit local sigue bloqueado por permisos de .git; no se declara realizado.

### Completado

- Fuente de verdad Chessops: snapshots Chess clonados al crear nodos, validación isLegal, generación SAN y destinos por chessgroundDests. Chessground es la representación, con libre edición solo en Editor.
- Movimientos legales de todas las piezas, indicadores de destinos, capturas, clavadas, seguridad del rey, los cuatro enroques y pérdida de derechos, captura al paso de ambos colores y selector explícito de dama/torre/alfil/caballo al coronar. Se puede cancelar antes de confirmar.
- Sincronización completa del tablero tras cada jugada y navegación: piezas, rey/torre, captura al paso, jaque, última jugada, turno y destinos. Se bloquea temporalmente la interacción hasta confirmar la jugada y durante la coronación.
- Árbol SAN con Inicio/Anterior/Siguiente/Final, selector y botones de jugadas. Jugar otra continuación conserva las ramas; repetir una jugada existente reutiliza su hijo. Inicio respeta la raíz del análisis, incluso si es una FEN intermedia.
- Detección de jaque, mate, ahogado y material insuficiente de Chessops. Triple repetición y 50 jugadas reclamables, incluida jugada anunciada sin ejecutar; quíntuple repetición y 75 jugadas automáticas. Prioridad del mate sobre las 75 jugadas.
- Repeticiones mediante equalsIgnoreMoves y ancestros de la rama actual. Se conserva el árbol y la historia suministrada por PGN; una FEN aislada comienza con una sola aparición conocida. No se suman ramas hermanas ni se inventan posiciones anteriores.
- Proyección FEN con contadores y casilla al paso reales, sin los recortes de toSetup/makeFen. Verificación de números enteros por separado y parsers con contadores neutrales para reglas. Incluye conservación de contadores PGN >150 y transición de jugada 9999 a 10000.
- Editor y Análisis mantienen responsabilidades separadas: sin cambios de borrador se conserva el árbol; editar el borrador crea una raíz nueva al analizar. Los árboles importados se vuelven a reconstruir y contrastar con sus FEN antes de usarlos como estado de análisis.
- Documentación en ANALYSIS.md; README, arquitectura y pruebas de importación adaptadas.

### Verificación aprobada

- npm.cmd test: 88 pruebas unitarias, cinco archivos, todas aprobadas.
- PLAYWRIGHT_CHANNEL=chrome npm.cmd run test:e2e -- --workers=1: 25 pruebas de navegador aprobadas; salida 0. Incluyen 11 de análisis, además de todas las regresiones de editor, importación y diseño adaptable.
- Navegador: destinos reales y rechazo de jugada ilegal, capturas, SAN/variantes sin duplicación, posición gráfica de rey y torre al enrocar, retirada del peón al paso, jaque visible, coronación pendiente/cancelable, subcoronación táctil, finales bloqueados y reclamaciones actuales/anunciadas sin modificar FEN.
- Historial PGN frente a FEN aislada comprobado tanto en pruebas unitarias como en navegador. Prueba de importación sin tráfico de archivos continúa aprobada.
- npm.cmd run lint, npm.cmd run format:check y npm.cmd run build: aprobados. Compilación TypeScript y Vite con Stockfish Full preparado.
- Verificadas API/documentación oficial de Chessops y Chessground y reglas FIDE aplicadas; referencias en ANALYSIS.md.

### Errores encontrados y corregidos

- El tipo Key de Chessground incluye a0 para piezas nuevas: se valida y convierte a casilla real antes de despachar una jugada de análisis.
- Los metadatos FEN no deben obtenerse de un toSetup con recortes de contadores o normalización al paso: proyección explícita desde la posición Chessops.
- Etiquetas de texto al reabrir el importador: nombres accesibles explícitos para los textarea reutilizados.
- Las pruebas del jaque consultan indicadores visibles; Chessground conserva nodos square ocultos en su caché DOM. La visibilidad real se comprobó al salir del jaque.
- La prueba de diálogo de importación selecciona ese diálogo por nombre, para distinguirlo del nuevo selector de coronación.

### Pendiente y límites

- git init reintentado: Permission denied creando .git. No se creó commit ni remoto. Commit previsto cuando sea posible: feat: add legal analysis board and variation history.
- Stockfish Worker/UCI sigue pendiente de integración; no se simulan puntuaciones ni búsquedas.
- Se usa la detección de material insuficiente de Chessops, sin prometer detección exhaustiva de todas las posiciones muertas por bloqueos especiales. No hay relojes ni acuerdos entre jugadores en este tablero local.
- Pruebas de navegador en Chrome con emulación móvil; no se ha realizado una prueba en teléfono físico ni despliegue Vercel en esta etapa.

### Cómo probar

Recargar la aplicación, pulsar Análisis y seleccionar e2 para ver e3/e4. Jugar y usar Inicio/Anterior/Siguiente; retroceder y elegir otra jugada crea una variante conservando la anterior. ANALYSIS.md contiene FEN listas para importar y probar enroques, captura al paso, coronación y posiciones terminales. Stockfish permanece identificado como motor sin conectar.

## Etapa 4 — Importación local de posiciones y partidas

Fecha: 2026-12-12. Estado: implementación y verificaciones completas; commit local bloqueado por permisos de .git. Esta sección es el estado actual; los bloqueos DNS de las etapas inferiores son históricos.

### Cierre final del despliegue

- Commit remoto final confirmado: e435a5bb8f13c67c79f8b7dc7cb35f2f76f56772 (documentación, formato y favicon vacío).
- Despliegue automático 4X2yPq1GTmTz8zHDryFR6Zt59gus: Ready, Production, Current, 17 segundos. Alias público https://domina-ajedrez.vercel.app/ abierto nuevamente y editor visible después de publicar.
- Los archivos de formato .gitattributes, .prettierignore y .prettierrc.json quedaron sincronizados. El commit local sigue bloqueado por permisos de .git; no se declara realizado.

### Completado

- Detección por contenido de FEN, PGN y ASCII; texto pegado, selector y arrastre de archivos .fen/.pgn/.txt, con soporte de múltiples archivos.
- Vista previa separada del documento actual. Solo una selección explícita y validada puede reemplazarlo; el reducer también valida la carga y permite deshacerla.
- FEN completo y estricto de seis campos, una o varias líneas, selector de posiciones, errores por entrada y conservación de las entradas válidas en lotes parcialmente incorrectos.
- PGN reconstruido con Chessops 0.15.2: SetUp/FEN, inicio con blancas o negras, múltiples partidas y árbol completo de jugadas/variantes. Navegación por posiciones, padres e hijos; selección de posición intermedia para el modo Análisis.
- Cobertura léxica, estructura y numeración de PGN verificadas para impedir que el parser tolerante omita contenido inválido silenciosamente. Una jugada ilegal en cualquier rama bloquea la partida completa, sin importar su prefijo como si fuera una partida válida.
- ASCII de ocho filas y columnas, piezas inglesas y puntos, con o sin espacios. Metadatos presentes revisables y ausentes solicitados explícitamente; sin deducir turno, enroques ni historial a partir de las piezas.
- Procesamiento mediante File API y TextDecoder dentro del navegador, sin fetch ni subida de los archivos. UTF-8, límites de tamaño/complejidad, errores de lectura y descarte de resultados asíncronos anteriores.
- Ejemplos descargables en public/examples; fixtures inválidos y parcialmente incorrectos en src/tests/fixtures. Especificación y pasos de prueba en IMPORT_FORMATS.md.
- Versiones directas fijadas a las instaladas, package-lock.json actualizado sin alterar el grafo resuelto y conservados los binarios generados fuera de Git.

### Verificación ejecutada y aprobada

- npm.cmd test: 50 pruebas unitarias, cuatro archivos, todas aprobadas.
- PLAYWRIGHT_CHANNEL=chrome npm.cmd run test:e2e -- --workers=1: 14 pruebas de navegador aprobadas; salida 0. Incluyen importación, error sin reemplazo, selección de partidas/variantes, metadatos ASCII, editor, gesto táctil, captura al paso, aislamiento, WASM y vistas de escritorio/tablet/móvil/320px.
- La prueba de importación por arrastre confirmó cero solicitudes de red durante la lectura y aplicación del archivo local.
- Capturas Playwright de escritorio, tablet, móvil y diálogo de importación; revisadas visualmente escritorio, móvil y diálogo móvil.
- npm.cmd run lint, npm.cmd run format:check y npm.cmd run build: aprobados. Build con comprobación TypeScript y preparación de los cuatro archivos Stockfish Full.
- API instalada contrastada con fuentes y documentación oficial de Chessops, Vite y Playwright; referencias en README e IMPORT_FORMATS.

### Errores encontrados y corregidos

- Selectores con etiquetas envolventes: nombres explícitos para los controles de importación y turno/captura al paso del editor.
- Desbordamiento horizontal de las coordenadas de Chessground: corregido su desplazamiento en la composición CSS; regresiones de tablet y móvil aprobadas.
- Advertencia React por etiqueta piece: las figuras de la paleta usan el elemento DOM y los recursos oficiales sin tratarlos como componentes React desconocidos.
- Cierre de servidores de prueba anidados en Windows: reemplazado por createServer dentro de globalSetup y cierre por API. Puerto de pruebas 4174 separado del servidor del usuario en 5173; configurable con PLAYWRIGHT_PORT.

### Pendiente y límites

- git init sigue devolviendo Permission denied al crear .git. No se creó commit ni remoto. Mensaje de commit previsto cuando sea posible: feat: import local FEN PGN and ASCII positions.
- Stockfish Worker/UCI y sus evaluaciones reales siguen pendientes; navegar al modo Análisis no simula una búsqueda.
- Solo ajedrez estándar y UTF-8. Los comentarios/NAG de PGN se aceptan sin visualización en el historial. No se demuestra alcanzabilidad histórica de FEN arbitrarias.
- Las pruebas móviles son emulación con Chrome, no una prueba en teléfono físico. Despliegue Vercel y auditoría completa de distribución GPL siguen pendientes.

### Cómo probar

Recargar la aplicación abierta y pulsar Importar. Pegar FEN/PGN, elegir o soltar un archivo de public/examples, revisar la vista previa y aplicar. En PGN, elegir partida y posición, navegar por las jugadas y variantes. En ASCII sin metadatos, completar los cinco campos antes de importar. Los archivos parcialmente incorrectos muestran las entradas bloqueadas y permiten elegir una válida sin alterar automáticamente la posición actual.

## Etapa 3 — Editor de posiciones

Fecha: 2026-12-12. Estado: código escrito; pruebas de ejecución, compilación y cierre BLOQUEADOS. Esta sección es el estado actual; las secciones inferiores conservan el historial de etapas anteriores.

### Cambios escritos

- EditorPosition mantiene tablero FEN y metadatos sin exigir legalidad mientras se edita. Serialización automática de los seis campos sin perder derechos ni casilla al paso inconsistentes.
- ChessBoard conserva una instancia de Chessground, actualiza estado/configuración y libera listeners al desmontarse. Edición libre de ambos colores, sin promoción ni enroque automáticos. Conserva los recursos Cburnett existentes.
- Paleta de las 12 piezas con dragNewPiece de Chessground y reemplazo forzado, más colocación por clic/toque. Modos mover y borrar; borrado con herramienta, clic derecho o arrastre fuera del tablero.
- Turno, cuatro derechos de enroque, casilla al paso y contadores conectados al documento. Tablero vacío e inicial restauran piezas y metadatos; son deshacibles.
- Reducer con snapshots inmutables de posición completa para deshacer/rehacer. Sin entradas duplicadas para operaciones sin cambio; nueva edición invalida el futuro. Orientación y herramienta no forman parte del historial de posición.
- Validación con parseBoardFen, parseFen y Chess.fromSetup. Mensajes específicos para ausencia/duplicación de reyes, peones en filas extremas, enroques inconsistentes y jaque incompatible con el turno. Comprobaciones adicionales de metadatos evitan la normalización silenciosa de enroques y captura al paso.
- El botón Analizar posición y la pestaña Análisis se bloquean ante errores. La transición vuelve a validar y conserva todos los datos; el tablero queda sin edición en ese modo. No se ha conectado aún Stockfish.
- Tests unitarios para validación/FEN e historial, y E2E para las 12 piezas, reemplazo, movimiento, borrado, recuperación, transición y edición táctil. Se adaptaron las pruebas visuales al modo inicial Editor.

### Verificación realizada

- Revisadas API oficiales de Chessground (movable.free, deleteOnDropOff, dragNewPiece con force, eventos change y ciclo de vida) y TypeDoc de Chessops (Board, Setup, FEN, Chess.fromSetup e IllegalSetup). Fuentes en README.
- npm install reintentado: ENOTFOUND registry.npmjs.org; continúan ausentes node_modules y package-lock.json.
- npm run build: falla en prebuild por Stockfish no instalado. npm test, test:e2e, lint y format:check: ejecutables ausentes. No se han comprobado tipos ni ejecutado pruebas unitarias/E2E ni capturas.
- node --check pasó para position.ts, editorReducer.ts, los dos tests unitarios nuevos y editor.spec.ts. Es únicamente una comprobación sintáctica de TypeScript sin JSX; no prueba reglas, tipos, imports ni comportamiento.
- git init reintentado: Permission denied en .git. Sin commit; la etapa sigue abierta.

### Pendiente y límites

- Recuperar red/escritura Git, instalar y fijar dependencias con lockfile, ejecutar las pruebas, corregir cualquier fallo y compilar antes del commit de cierre.
- Verificar arrastre/gestos reales, reemplazos del mismo color, coordinación de eventos asíncronos de Chessground e historial en navegador, incluidos móvil y React StrictMode.
- La legalidad disponible en Chessops y las comprobaciones de metadatos no demuestran alcanzabilidad histórica desde la posición inicial. No se implementa retroanálisis ni motor propio.
- Importación de FEN, jugadas legales en modo Análisis, árbol de continuaciones y motor real siguen fuera de esta etapa.

### Cómo probar cuando sea posible instalar

Abrir npm run dev: vaciar, colocar reyes, añadir o arrastrar piezas, editar metadatos y revisar FEN. Crear un segundo rey o quitar una torre con su derecho activo debe bloquear Análisis y mostrar la causa. Corregir, usar Analizar posición y volver a Editor: debe conservarse toda la posición. Ejecutar npm test y npm run test:e2e -- src/tests/e2e/editor.spec.ts; después lint, formato y build. Estos pasos siguen pendientes de ejecución satisfactoria.

## Etapa 2 — Estructura visual principal

Fecha: 2026-12-12. Estado: implementación escrita; verificación visual y cierre BLOQUEADOS.

### Cambios

- App compone tablero grande, espacio vertical de evaluación sin puntuación ficticia, panel derecho, herramientas, selector Editor/Análisis e historial vacío.
- ChessBoard instancia Chessground real con FEN inicial de Chessops. Importa las hojas oficiales base, brown y cburnett, sin Canvas, cuadrícula ni piezas propias. Modo de visualización: aún no se pueden mover ni colocar piezas.
- Controles conectados a estado React para orientación, coordenadas y cambio de panel. No se simula ejecución de Stockfish ni una sesión de edición.
- Estética oscura sobria con referencia en las dos páginas de Lichess solicitadas; CSS de composición propio, sin marcas externas. En anchos hasta 960px el tablero va arriba y el panel debajo.
- Atribución Cburnett visible y documentación de licencia GPLv2+ de Colin M. L. Burnett según COPYING.md oficial de Lila. Hojas de Chessground bajo GPLv3+ según paquete; se eligieron sus recursos incluidos, sin imágenes de tablero de Lila.
- Prueba Playwright workspace.spec.ts escrita para 1440×900, 768×1024, 390×844 y 320×740: piezas, imágenes cargadas, geometría, coordenadas, orientación, selector, overflow y capturas completas adjuntas.

### Verificación realizada y límites

- Revisadas referencias web, README/API de Chessground y demo.html oficial, que confirma los tres nombres de las hojas CSS utilizadas. No se ha contrastado todavía el contenido del paquete instalado.
- npm install intentado de nuevo: ENOTFOUND registry.npmjs.org. Continúa sin dependencias instaladas ni lockfile.
- npm run build intentado: falla en prebuild porque Stockfish no está instalado.
- npm run test:e2e intentado: Playwright no está instalado. No se generaron ni inspeccionaron capturas; el diseño no se declara visualmente validado.
- git init intentado: Permission denied creando .git. Sin commit. Etapa sin cerrar.
- Pendiente ejecutar las verificaciones al recuperar acceso a npm, corregir incompatibilidades o desbordamientos que aparezcan y revisar las capturas. El motor y el editor completo permanecen pendientes.

### Cómo probar al recuperar la instalación

Ejecutar npm install, npx playwright install chromium, npm run dev y npm run test:e2e -- src/tests/e2e/workspace.spec.ts. Revisar las capturas de test-results; comprobar giro, coordenadas y selector. Ejecutar después build, lint y Vitest antes del commit de cierre.

## Etapa 1 — Base React / TypeScript / Vite

Fecha: 2026-12-12. Estado: EN CURSO, bloqueada por entorno. No se declara completada ni funcional.

### Cambios escritos

- package.json con React, TypeScript, Vite, Chessground, Chessops, Stockfish 19.0.2, Vitest, Playwright, ESLint y Prettier. Stockfish fijado según publicación oficial v19.0.2; Chessground 10.5.0 según package.json oficial. Los demás selectores latest son provisionales hasta resolver y fijar versiones.
- Estructura src solicitada, entrada React y página mínima en español, sin editor ni análisis simulado.
- TypeScript estricto, ESLint plano, Prettier, configuración Vitest y Playwright; tests escritos pero no ejecutados.
- scripts/prepare-engine.mjs copia exclusivamente variantes Full multihilo y Full de un hilo desde el paquete npm. Comprueba versión y entrada de integridad del lockfile; genera manifiesto SHA-256. Pendiente validación sobre paquete instalado.
- Cabeceras COOP/COEP en Vite dev/preview y configuración estática propuesta para Vercel.
- .gitignore excluye node_modules, binarios generados, build y resultados. .gitattributes normaliza finales de línea. .npmrc solicita guardado de versiones exactas.
- README.md con comandos y límites; LICENSE con texto íntegro GPLv3 (copia sin modificar del texto local distribuido con gettext); THIRD_PARTY_NOTICES.md con licencias, fuentes y requisitos de distribución.
- Documentación oficial consultada para todas las herramientas principales; fuentes en README. La consulta no reemplaza la prueba de API instalada.

### Verificación y errores encontrados

- Node v24.16.0 y npm 11.13.0 disponibles.
- npm view e instalación intentados: ENOTFOUND al resolver registry.npmjs.org. Caché npm sin paquetes disponibles. No se descargaron dependencias ni se generó package-lock.json. No se fabricó un lockfile.
- npm run dev y npm run build intentados: fallan en preparación por ausencia de node_modules/stockfish, consecuencia de la instalación bloqueada. No se verificó HTTP, React, MIME WASM ni aislamiento en navegador.
- node --check de scripts/prepare-engine.mjs y eslint.config.js: sintaxis válida. JSON y estructura revisados con herramientas de Node/PowerShell; esto no acredita compatibilidad de las dependencias.
- npm test, npm run lint, npm run test:e2e y npm run format:check intentados: ejecutables no disponibles porque la instalación quedó bloqueada. No hay resultados aprobados de Vitest, Playwright, ESLint ni Prettier.
- git init intentado de nuevo: Permission denied creando .git. Sin repositorio ni commit; no se ha eludido la restricción.

### Pasos para cerrar la etapa

1. Restablecer acceso al registro npm y escritura de metadatos Git.
2. Instalar dependencias, fijar las versiones efectivamente resueltas y generar/revisar package-lock.json; comprobar después instalación reproducible mediante npm ci.
3. Verificar archivos reales del paquete Stockfish y su preparación; comprobar fuentes/licencias instaladas y avisos transitivos.
4. Instalar Chromium con Playwright; ejecutar formato, lint, Vitest, E2E, dev y build. Corregir cualquier incompatibilidad antes de declarar completa la etapa.
5. Crear el commit local de cierre únicamente cuando pasen las verificaciones. No hay remoto configurado ni publicación.

La sección siguiente conserva el registro histórico de la etapa 0. Sus pendientes se interpretan con el estado actual descrito arriba.

## Etapa 0 — Instrucciones y arquitectura

Fecha: 2026-12-12. Alcance: documentación, sin implementar la aplicación.

### Cierre final del despliegue

- Commit remoto final confirmado: e435a5bb8f13c67c79f8b7dc7cb35f2f76f56772 (documentación, formato y favicon vacío).
- Despliegue automático 4X2yPq1GTmTz8zHDryFR6Zt59gus: Ready, Production, Current, 17 segundos. Alias público https://domina-ajedrez.vercel.app/ abierto nuevamente y editor visible después de publicar.
- Los archivos de formato .gitattributes, .prettierignore y .prettierrc.json quedaron sincronizados. El commit local sigue bloqueado por permisos de .git; no se declara realizado.

### Completado

- AGENTS.md conserva los 19 requisitos permanentes y el procedimiento de cierre de etapas.
- ARCHITECTURE.md propone módulos, estado, editor, validación, protocolo UCI, recursos, distribución y criterios de aceptación.
- Revisada la documentación oficial de React, TypeScript, Vite, Chessground, Chessops, Stockfish.js y Vercel; enlaces en ARCHITECTURE.md.
- Carpeta inicial vacía; intento de inicializar Git bloqueado por permisos del entorno.

### Decisiones técnicas propuestas

- SPA React con TypeScript y Vite, sin backend.
- Chessground representa; Chessops valida y aplica reglas.
- Separar Setup editable de posición legal analizable.
- Stockfish 19 Full NNUE en Worker, multihilo preferente y Full de un hilo como alternativa.
- Artefactos de motor fijados por versión/hash, preparados durante build y servidos desde el mismo origen.
- Serializar UCI y descartar resultados de búsquedas invalidadas.
- GPL-3.0-or-later propuesta para el código; auditoría por dependencia y recurso antes de distribuir.

### Verificación de esta etapa

- Comprobación documental: presencia de los 19 requisitos, archivos y secciones requeridas.
- Verificados los 19 requisitos numerados y la ausencia de package.json. Revisión de espacios y marcadores de conflicto mediante PowerShell; git diff no disponible porque no se pudo inicializar el repositorio.
- Pruebas de aplicación y compilación: no aplicables; no existen package.json, código ejecutable ni dependencias instaladas. No se afirma que haya una aplicación funcional.
- Commit local pendiente: git init devolvió Permission denied al crear .git. No se creó ningún commit. Mensaje propuesto cuando se habilite escritura de metadatos Git: docs: establish project instructions and architecture.

## Pendiente

1. Base React/TypeScript/Vite, versiones fijadas, comandos de desarrollo, tipos/lint/build y licencias iniciales.
2. Editor real con Chessground y validación Chessops.
3. Integración y prueba técnica real de Stockfish Full, capacidades y cabeceras.
4. Análisis MultiPV y árbol de continuaciones.
5. Pruebas de dispositivos, despliegue Hobby y preparación completa para distribución GPL.

## Errores y límites conocidos

- No hay aplicación ejecutable ni pruebas de runtime todavía.
- Cierre Git bloqueado: el entorno permite escribir documentos pero restringe la escritura de .git. No se ha intentado eludir esa restricción.
- Compatibilidad real, consumo de memoria, tamaños finales, descarga de motor y despliegue Vercel pendientes de comprobar.
- No se garantiza alcanzabilidad histórica de toda FEN; se usará la validación disponible en Chessops y se documentarán sus límites.
- rg no está instalado en este entorno; se utilizan cmdlets PowerShell para inspeccionar archivos.
- No se han incorporado todavía LICENSE ni avisos de terceros porque esta etapa solo propone la arquitectura y no integra dependencias; son necesarios antes de distribuir la aplicación.

## Cómo revisar esta etapa

Leer AGENTS.md y ARCHITECTURE.md. Todavía no corresponde ejecutar npm install, npm test ni npm run build. Para completar el registro desde una terminal local con permisos: git init, git add AGENTS.md ARCHITECTURE.md PROGRESS.md, git diff --cached --check y git commit -m "docs: establish project instructions and architecture".
