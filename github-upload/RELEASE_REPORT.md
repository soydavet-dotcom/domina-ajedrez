# Entrega 1.0.0 — DÓMINA | AJEDREZ

Fecha: 2026-12-13, America/Bogota. Versión de aplicación fijada: 1.0.0. Motor: Stockfish 19, paquete Stockfish.js 19.0.2 de nmrugg; Full NNUE multihilo preferido. Revisión fuente: `6ab3d63f7fe06d609b113f1caff2eac039542843`.

## Preparación

- README completo: instalación, desarrollo, build, publicación Hobby, límites, actualización de motor, modificación de recursos y pruebas.
- LICENSE conserva GPLv3 íntegra; COPYRIGHT.md aplica GPL-3.0-or-later al código propio. THIRD_PARTY_LICENSES.md documenta ejecución y herramientas; fuentes y licencias originales se ofrecen junto al binario en /sources/index.html.
- Fuentes del motor, redes NNUE y paquetes de ejecución exactos se obtienen mediante scripts y hashes fijados. El motor no tiene parches. Se proporciona receta C++ con Emscripten 6.0.9; esa recompilación no está verificada en Windows sin toolchain.
- Eliminado p.txt vacío y marcadores redundantes de carpetas ya implementadas. No se encontraron funciones simuladas en el producto. Los placeholders HTML de campos de entrada son ejemplos de sintaxis, no funcionalidades falsas.
- Las pruebas permanecen en las fuentes abiertas; una comprobación del grafo de Vite impide incluirlas, junto a Playwright/Vitest/axe, en los módulos del bundle público. No se suben node_modules ni binarios generados a Git.
- GitHub Actions configurado para push/PR/ejecución manual con instalación reproducible, lint/formato, unidades, E2E, build y Full real sobre dist. Sin secretos ni contratación de servicios. Su ejecución remota aún no se ha comprobado.

## Verificación de esta entrega

| Verificación de 1.0.0                           | Resultado                                                                                                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| npm ci sobre exportación limpia                 | Aprobado: 148 paquetes; auditoría npm sin vulnerabilidades conocidas                                                                             |
| Vitest                                          | 123/123 aprobadas, diez archivos                                                                                                                 |
| E2E Chrome completo                             | 50/50 aprobadas, sin omitidas/reintentos; 1,4 minutos                                                                                            |
| Accesibilidad/teclado tras ajuste final de foco | 4/4 aprobadas; quince análisis axe, escritorio/tablet/móvil y consola                                                                            |
| ESLint                                          | Aprobado                                                                                                                                         |
| TypeScript y Vite build                         | Aprobados; 88 módulos; servicio del motor diferido                                                                                               |
| release:verify                                  | Aprobado: diez archivos de fuentes/redes, seis JS/WASM y 115 archivos de texto comprobados; sin patrones de credenciales conocidos               |
| Full real en dist                               | Aprobado: versión 1.0.0, fuentes accesibles, COOP/COEP, crossOriginIsolated/SAB, Full multihilo, mejor jugada legal, móvil, consola y liberación |

Formato final aprobado con npm run format:check, después de corregir el estilo de scripts/verify-release.mjs. Directorio habitual restaurado con npm install tras el bloqueo descrito abajo. La revisión del grafo confirma que tests/Playwright/Vitest/axe no se importan al bundle. No se encontraron credenciales en los patrones revisados ni configuración de servicios de pago; no se promete detectar todo secreto posible. No se ejecutó GitHub Actions en remoto por el bloqueo de publicación.

Las fuentes corresponden al código local de esta entrega. La instalación/build desde npm reproduce los binarios originales; no confundirlo con recompilar C++ desde cero, pendiente de ejecutar. No se han reducido Skill Level ni Elo para aprobar las pruebas. Las vistas móviles son emulación.

La primera ejecución npm ci sobre el directorio de trabajo encontró EPERM al intentar reemplazar un módulo nativo Rolldown en uso. El acceso CIM/procesos del entorno no permite identificar/cerrar de forma segura el proceso que lo retiene. Se prueba además una instalación limpia de la exportación de fuentes, sin modificar permisos ni detener procesos desconocidos.

## Publicación y tag

La URL existente es https://domina-ajedrez.vercel.app/ . Se comprobó HTTP 200 y cabeceras COOP same-origin / COEP require-corp. `/version.json` devuelve 404: no se ha publicado el build 1.0.0 preparado aquí. No se declara publicado 1.0.0 mientras no se suba y se verifique el build correspondiente.

Se abrió además esa URL real en un navegador aislado para evitar contenido de otras pestañas: editor visible, Análisis, carga de Stockfish 19 Full NNUE multihilo, identificación «Stockfish 19 WASM Multithreaded · 4 hilos», búsqueda completa a profundidad 8 con tres PV y mejor jugada e4 desde posición inicial; se liberó el motor y volvió a «Motor sin cargar». Esto confirma que Full funciona en la versión pública anterior en ese navegador, no que esta entrega esté publicada. El crossOriginIsolated=true se comprobó directamente en las pruebas Playwright locales de dist; no se presenta una lectura directa equivalente del flag remoto.

Git local no está inicializado: `git init` devuelve Permission denied al escribir .git. No se creó commit ni tag v1.0.0 y no se intenta eludir esa restricción.

El acceso a la ventana Chrome existente fue rechazado por la revisión automática: la ventana activa mostraba YouTube y elevarla podía exponer contenido privado ajeno a GitHub/Vercel. No se evitó esa decisión mediante otras entradas. Publicar por UI y crear el tag remoto requieren una ventana autorizada disponible. No hay GitHub CLI ni tokens de GitHub/Vercel disponibles en el entorno.

## Pasos de cierre cuando haya acceso

El remoto ya tiene historial: no ejecutar un push forzado ni crear una raíz incompatible. Desde una terminal local con permisos, clonar el repositorio existente en otra carpeta y copiar allí las fuentes de `release/github-upload` (sin generados), revisar el diff y crear el commit sobre su rama main:

```sh
git clone https://github.com/soydavet-dotcom/domina-ajedrez.git domina-ajedrez-release
cd domina-ajedrez-release
# Copiar aquí el contenido de release/github-upload conservando carpetas.
git add .
git commit -m "release: prepare version 1.0.0"
git push origin main
```

Después de pasar CI y verificar la URL real, crear el tag en ese commit:

```sh
git tag -a v1.0.0 -m "DÓMINA | AJEDREZ 1.0.0"
git push origin v1.0.0
```

Con la integración GitHub existente Vercel debería construir main con npm ci y npm run build. Confirmar plan Hobby y Ready; abrir la URL real y verificar `/version.json` application=1.0.0, `/sources/index.html`, crossOriginIsolated y Full multihilo mediante `npm run deploy:verify -- https://domina-ajedrez.vercel.app/`. No cambiar a Lite ni contratar Pro para resolver publicación.

## Limitaciones

Las pruebas móviles son emulación, no Android/iOS físicos. Edge/Firefox, Safari real, accesibilidad con lector de pantalla completo y compilación C++ independiente siguen pendientes según QA_REPORT.md. Los datos locales pueden borrarse con el navegador; PGN regenerado no conserva todos los comentarios/NAG; FEN no proporciona historial de repetición anterior. No hay backend, API de análisis, cuentas de aplicación ni servicios de pago.
