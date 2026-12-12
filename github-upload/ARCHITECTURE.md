# Arquitectura propuesta

Estado: propuesta inicial, con base, editor, importación local y tablero de análisis legal implementados. El estado ejecutado y verificado se registra en PROGRESS.md. Fecha de revisión: 2026-12-12.

Actualización de estructura: por instrucción del usuario, la base utiliza src/components, features/{board,editor,analysis,engine,import-export,history}, hooks, services, types, utils, styles y tests. Esta estructura sustituye las ubicaciones inicialmente propuestas en la tabla siguiente, conservando las responsabilidades. La instalación local ya está disponible y el build está verificado; los bloqueos anteriores permanecen en el registro histórico.

Importación: features/import-export separa detección, FEN estricto, ASCII, cobertura léxica PGN, reconstrucción con Chessops y diálogo de vista previa. El resultado tipado contiene entradas válidas/incorrectas y un árbol de posiciones para PGN; la aplicación solo aplica una selección explícita después de volver a validar. features/history muestra el árbol importado, y el reducer del editor permite deshacer la aplicación de una posición. No hay subidas ni llamadas remotas para procesar archivos. El formato y los límites están en IMPORT_FORMATS.md.

Análisis legal: features/analysis/analysisState mantiene snapshots Chess de Chessops en un árbol con padres/hijos, SAN, reclamaciones y navegación. Chessground recibe chessgroundDests y el FEN proyectado del snapshot; sus cambios visuales se revalidan y no son el estado autoritativo. services/chessPosition conserva contadores y captura al paso. PromotionDialog confirma las coronaciones. Se conservan ancestros PGN para repeticiones y se usan únicamente posiciones observadas en la rama elegida. ANALYSIS.md documenta la implementación y los límites; Stockfish Worker/UCI sigue pendiente.

## Alcance inicial

SPA estática de ajedrez estándar. Editor libre de piezas y metadatos FEN; validación explícita antes de analizar; análisis local con varias líneas y navegación de continuaciones. Sin conexión con partidas de otras plataformas. Chess960 y otras variantes quedan fuera del alcance inicial.

## Responsabilidades

| Capa / ubicación propuesta | Responsabilidad                                                                                          |
| -------------------------- | -------------------------------------------------------------------------------------------------------- |
| src/app/                   | Composición React, estado mediante reducer y contexto, distribución adaptable                            |
| src/features/editor/       | Paleta de piezas, colocar/eliminar, turno, enroques, captura al paso y contadores; importar/exportar FEN |
| src/features/board/        | Adaptador React de Chessground; creación, actualización y destrucción de su instancia                    |
| src/domain/chess/          | Adaptador de Chessops: Setup, validación, posición legal, destinos, aplicación de jugadas, FEN y SAN     |
| src/features/analysis/     | Evaluación, profundidad, nodos, MultiPV, controles y selección de continuaciones                         |
| src/domain/variations/     | Árbol de nodos con padre, jugada, FEN resultante e hijos; posición raíz independiente                    |
| src/engine/                | Cliente UCI tipado, parser, selección de variante Full, ciclo de vida y coordinación de búsquedas        |
| src/shared/                | Controles reutilizables, textos españoles y utilidades generales                                         |
| public/engine/             | JS y WASM versionados generados durante preparación/build, servidos desde el mismo origen                |
| scripts/                   | Preparación reproducible y comprobación de hashes de artefactos del motor                                |
| tests/                     | Pruebas de dominio, integración y navegador                                                              |

No crear estos módulos como archivos vacíos en esta etapa. Instalar y fijar versiones exactas con lockfile en la siguiente etapa, tras verificar sus API. No añadir una biblioteca de estado o router sin una necesidad concreta.

## Posiciones y tablero

El estado de edición es un Setup que puede estar incompleto. Se conserva separado de la última posición válida y nunca se envía al motor si falla la validación. Parsear FEN y validar el Setup con Chessops son pasos distintos. Mostrar errores en español sin corregir silenciosamente turno o derechos de enroque.

Chessops será la única autoridad para las reglas. Chessground solo representa el estado y comunica interacciones; recibe destinos legales en modo análisis y permite edición libre en modo editor. Transformar sus coordenadas mediante adaptadores tipados. Resolver promociones antes de confirmar la jugada y delegar en Chessops enroque, captura al paso, jaque y finales.

La validación estructural y de legalidad disponible en Chessops no equivale a probar que toda posición tiene una historia alcanzable desde el inicio. No prometer un solucionador de retroanálisis. Documentar los límites concretos tras probar la versión instalada. Una FEN aislada tampoco contiene el historial necesario para determinar todas las repeticiones.

## Motor local real

Usar Stockfish.js de Nathan Rugg como distribución WASM de Stockfish 19, variante Full NNUE. El README consultado enlaza la publicación v19.0.2; está instalada y ejecutada en Chrome. Según la ampliación explícita de alcance, Lite de un hilo se admite solo como último recurso tras fallar ambas variantes Full, con aviso visible. No usar ASM ni resultados simulados.

Preferir Full multihilo cuando estén disponibles aislamiento de origen y capacidades WASM requeridas. Ofrecer Full de un hilo como alternativa de compatibilidad, informando del modo activo. Ambas variantes conservan la red Full. Comprobar capacidades y manejar fallos reales de memoria/instanciación; un navegador incompatible debe mostrar el error, sin análisis simulado.

Servir los archivos oficiales desde el mismo origen y arrancar el JS oficial en un Web Worker. No asumir que el cargador generado sea un módulo ES ni reempaquetarlo con Vite sin comprobar su documentación. React no procesa la búsqueda en el hilo principal.

Flujo UCI: iniciar Worker → uci/uciok → configurar opciones anunciadas → isready/readyok → position fen … [moves …] → go. Leer info (depth, score cp/mate, multipv, nodes, nps, pv) y bestmove. Normalizar la evaluación a perspectiva de blancas; conservar límites lowerbound/upperbound y tratar mate por separado. Convertir PV UCI a SAN con Chessops, validando cada jugada.

Serializar las búsquedas: ante cambio de posición, invalidar resultados visibles, enviar stop y esperar bestmove de la búsqueda anterior antes de iniciar la siguiente. Asociar eventos a una generación local y no atribuir líneas tardías a otra FEN. UCI no incluye identificadores de petición. Incorporar timeout y reinicio controlado. Destruir Workers y listeners al salir; evitar instancias duplicadas por el ciclo de efectos de React.

Permitir detener, reanudar y ajustar recursos. Consultar las opciones reales del motor, limitar Threads/Hash a valores compatibles y ofrecer ajustes según dispositivo. No asumir que hardwareConcurrency representa memoria disponible. Cargar el motor bajo demanda y mostrar estados reales de descarga, inicialización, análisis y error. Las cifras de progreso solo se muestran si se pueden medir.

## Interfaz

Referencia: editor y análisis de Lichess. Tablero protagonista, controles sobrios, panel de variantes y evaluación; sin logotipos nuevos, fondos decorativos ni ilustraciones propias. En escritorio, tablero y panel adyacentes; en pantallas estrechas, panel debajo. Soportar arrastre y selección por toque, controles con etiquetas, foco visible y entrada FEN accesible. Verificar interacción táctil en dispositivos reales además de emulación.

Reutilizar CSS y recursos abiertos de Chessground y elegir piezas existentes con licencia comprobada por archivo. No asumir que todos los recursos de Lichess comparten licencia ni copiar su marca. CSS adaptable propio solo para composición y controles, sin reconstruir el tablero.

## Distribución y Vercel Hobby

Build estático Vite con salida dist, sin funciones serverless. Preparar motor mediante descarga fijada por versión y SHA-256 durante build, sin añadir binarios grandes al repositorio. Documentar origen, hashes y fuentes correspondientes. Verificar el tamaño real y las cuotas vigentes antes de desplegar: el límite de subida de fuentes por CLI no debe confundirse con un límite por archivo servido. No se ha probado todavía ningún despliegue.

Configurar tanto desarrollo como preview y Vercel con Cross-Origin-Opener-Policy: same-origin y Cross-Origin-Embedder-Policy: require-corp. Verificar HTTPS, crossOriginIsolated, SharedArrayBuffer y MIME application/wasm en el despliegue real. Evitar recursos externos que incumplan aislamiento. Cachear artefactos con rutas versionadas; no cachear indefinidamente HTML. No se requiere Service Worker para el primer alcance.

## Código abierto y licencias

Propuesta: código del proyecto bajo GPL-3.0-or-later, compatible con las dependencias de ajedrez consultadas. Antes de distribuir: incorporar texto completo LICENSE, avisos conservados, THIRD_PARTY_NOTICES con versión/autor/origen/licencia de cada dependencia y recurso, y acceso al código fuente correspondiente. Para WASM incluir acceso a fuentes exactas, redes y scripts/instrucciones de construcción exigibles; un enlace genérico a la rama principal no basta para identificar el artefacto distribuido. Verificar licencias de las redes y recursos elegidos. Esta etapa no incluye binarios ni recursos de terceros y no declara completada esa auditoría.

## Etapas y criterios de aceptación

| Etapa                            | Resultado y verificación requerida                                                                                                       |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 0. Instrucciones y arquitectura  | Documentos coherentes, enlaces revisados, diff sin errores y commit local                                                                |
| 1. Base React/TS/Vite            | Instalación reproducible, tipos estrictos, lint, build y página mínima real; documentación de ejecución y licencias iniciales            |
| 2. Editor                        | Chessground + Chessops; pruebas FEN válida/inválida, reyes, jaques, peones, enroques y captura al paso; interacción de escritorio/táctil |
| 3. Prueba técnica Stockfish Full | Artefactos y hashes verificados; uciok/readyok, búsqueda y bestmove reales en Worker; multihilo y Full de un hilo; cabeceras y memoria   |
| 4. Análisis y continuaciones     | MultiPV, SAN, promociones, árbol navegable, cancelación y cambio rápido de FEN sin datos obsoletos; tests de integración                 |
| 5. Compatibilidad y publicación  | Build, pruebas E2E, dispositivos reales, Vercel Hobby, cabeceras reales y auditoría de distribución GPL                                  |

Proponer Vitest para dominio/parser y Playwright para flujo en navegador; verificar su documentación oficial antes de incorporarlos. Los tests de integración del motor deben usar WASM real. Dobles de prueba solo para probar estados y carreras del protocolo, nunca como motor de producto.

## Fuentes oficiales consultadas

- React: https://react.dev/learn
- TypeScript: https://www.typescriptlang.org/docs/
- Vite: https://vite.dev/guide/
- Chessground (API, CSS, licencia y límites): https://github.com/lichess-org/chessground
- Chessops (Setup, Position, FEN, SAN y licencia): https://github.com/niklasf/chessops
- Stockfish.js (Full 19, Worker y aislamiento): https://github.com/nmrugg/stockfish.js
- README de Stockfish.js: https://raw.githubusercontent.com/nmrugg/stockfish.js/master/README.md
- Aislamiento del navegador: https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated
- Configuración Vercel: https://vercel.com/docs/project-configuration
- Límites Vercel: https://vercel.com/docs/limits

La documentación remota puede cambiar. Estas consultas validan la propuesta; no sustituyen comprobar las versiones instaladas y el comportamiento real en las siguientes etapas.
