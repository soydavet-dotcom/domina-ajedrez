# Primera publicación en Vercel Hobby

Estado: publicado en https://domina-ajedrez.vercel.app/ mediante el repositorio https://github.com/soydavet-dotcom/domina-ajedrez . Root Directory: github-upload. Build remoto Ready; Full multihilo y aislamiento verificados en Chrome. La ejecución Playwright remota está bloqueada por el DNS del ejecutor; no se presenta como aprobada. Ver PROGRESS.md para evidencias y límites.

## Configuración

| Ajuste                      | Valor                                              |
| --------------------------- | -------------------------------------------------- |
| Tipo                        | SPA estática de Vite, sin Functions ni backend     |
| Framework Preset            | Vite                                               |
| Install Command             | `npm ci --include=dev`                             |
| Build Command               | `npm run build`                                    |
| Output Directory            | `dist`                                             |
| Node.js                     | `24.x`, también indicado en `.nvmrc`               |
| Root Directory              | Raíz del repositorio, donde está package.json      |
| Variables secretas/API keys | Ninguna                                            |
| Plan                        | Hobby, cuenta personal y uso personal/no comercial |

package-lock.json fija las versiones e integridades de dependencias. `npm ci` falla si package.json y el lockfile difieren. Vercel solo permite fijar la versión mayor de Node y actualiza menores/parches; esto no es una promesa de builds idénticos byte a byte entre toolchains diferentes.

postinstall y prebuild ejecutan el preparador de Stockfish. Los binarios oficiales se obtienen del paquete npm bloqueado, dentro del build, y no se suben a Git. No se compila C++ en Vercel ni se utilizan servicios de pago. GitHub Actions ejecuta comprobaciones independientes; la integración nativa de Vercel hace el despliegue sin tokens de CI.

## Límites consultados el 2026-12-12

| Elemento                                | Documentación oficial / medición                                                                                                           |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Vercel Hobby, subida de fuentes por CLI | 100 MB por subida de fuentes; la sección explica expresamente que es el límite del CLI                                                     |
| Build Vercel                            | Hasta 45 minutos; los archivos de salida se generan después de obtener las fuentes                                                         |
| Archivos de salida                      | La documentación no enumera un límite de tamaño por WASM generado; no confundir el límite de subida CLI con garantía de aceptación del CDN |
| Full multihilo instalado                | WASM: 99.076.105 bytes, 94,49 MiB                                                                                                          |
| Full single instalado                   | WASM: 99.169.054 bytes, 94,57 MiB                                                                                                          |
| Total de los seis JS/WASM preparados    | Aproximadamente 200,18 MB decimales; se conserva Full y sus alternativas                                                                   |
| Cloudflare Pages Free                   | 25 MiB por archivo; los Full monolíticos no caben                                                                                          |

La vía elegida es **GitHub → build de Vercel**. Un archivo individual menor de 100 MB no implica que sea viable subir todos los binarios juntos por CLI; tampoco demuestra que el build se haya publicado. La aceptación efectiva debe comprobarse con los logs y la URL real.

Hobby es gratuito para proyectos personales y no comerciales. Tiene cuotas de transferencia y solicitudes; cada primera descarga Full ronda los 99 MB antes de compresión. La caché ayuda en visitas repetidas, pero no elimina la transferencia de usuarios nuevos. No activar Pro, prueba de Pro, Blob, R2 ni add-ons para resolver este despliegue.

## Cabeceras, MIME y caché

vercel.json configura COOP same-origin, COEP require-corp y nosniff. El motor se sirve con CORP same-origin. JS usa text/javascript y WASM application/wasm. La aplicación y el motor pertenecen al mismo origen HTTPS, sin proxy de análisis.

Cada instalación genera una carpeta `/engine/19.0.2-HASH/` donde HASH depende de los nombres, tamaños y SHA-256 de los seis binarios, versión e integridad npm. La aplicación incorpora esa ruta en su bundle. JS, WASM y Copying.txt de esa carpeta usan `public, max-age=31536000, immutable`. Una revisión de binarios cambia la URL; no se reutiliza la misma URL con bytes distintos.

`/engine-manifest.json`, `/` e `/index.html` revalidan (`max-age=0, must-revalidate`). El manifiesto expone versión, directorio, tamaño y SHA-256 de cada archivo. Los bundles de Vite en `/assets/` también son inmutables por su hash. No se añade un rewrite global que convierta un WASM inexistente en index.html.

El preparador limpia exclusivamente public/engine, una carpeta generada dentro del proyecto, para no acumular binarios antiguos en dist. Durante un redespliegue una pestaña antigua que aún no descargó su motor puede necesitar recarga; el nuevo deploy no garantiza conservar archivos exclusivos del deploy anterior.

Vite reproduce estas reglas en dev/preview para ensayarlas localmente. Esa reproducción no prueba cómo responde el CDN de Vercel.

## Acceso y publicación paso a paso

1. Iniciar sesión en [GitHub](https://github.com/login) y [Vercel](https://vercel.com/login) desde Chrome. Si es necesario crear cuentas, completar personalmente la creación y sus términos. En Vercel seleccionar **Hobby / uso personal**, sin contratar ni activar prueba de Pro. No compartir contraseñas, códigos ni tokens en el chat.
2. En GitHub, crear un repositorio personal público llamado `domina-ajedrez` (o un nombre libre). No añadir README, licencia ni gitignore desde el asistente: el proyecto ya los incluye.
3. Desde una terminal propia con permisos Git, en la carpeta del proyecto, ejecutar `git init`, `git add .`, `git diff --cached --check`, `git commit -m "feat: prepare Vercel Hobby release"`, `git branch -M main`. Copiar el comando **git remote add origin** que muestre GitHub para el repositorio realmente creado; después `git push -u origin main`. No inventar ni copiar una URL de otra cuenta.
4. Si este entorno sigue impidiendo escribir .git, ejecutar `npm.cmd run release:source`. La carpeta **release/github-upload** contiene únicamente las fuentes publicables, incluido index.html y el lockfile. En el repositorio vacío de GitHub, usar **uploading an existing file** o **Add file → Upload files**, arrastrar el **contenido** de esa carpeta y hacer Commit. Deben quedar package.json, index.html, src y scripts en la raíz, no dentro de github-upload. Si el navegador no incluye archivos ocultos, subir también .gitignore, .vercelignore, .nvmrc, .prettierignore, .prettierrc.json, .gitattributes y .github/workflows/check.yml. No subir el ZIP como si fuera el proyecto, ni la carpeta original con node_modules.
5. En [Vercel New Project](https://vercel.com/new), elegir la cuenta personal Hobby e **Import Git Repository**. Conectar GitHub y autorizar la aplicación Vercel únicamente para ese repositorio. Esa autorización de acceso se realiza personalmente en GitHub. Importar el repositorio.
6. Revisar los valores de la tabla anterior. vercel.json los proporciona. No añadir variables secretas; no establecer NODE_ENV=production para omitir herramientas de build. El install explícito incluye devDependencies.
7. Pulsar **Deploy**. Esperar estado **Ready** y abrir el dominio de producción que Vercel muestre realmente. Si aparece una pantalla de autenticación de preview, usar la URL de producción accesible para esta prueba; no desactivar protecciones de otras aplicaciones.
8. Compartir aquí la URL exacta obtenida. Solo tras probarla con navegador y motor real se registrará como publicada y verificada.

El nombre sugerido del repositorio no implica que exista ni determina una URL de despliegue.

## Prueba reproducible de la URL real

```powershell
$env:PLAYWRIGHT_CHANNEL='chrome'
npm.cmd run deploy:verify -- URL_HTTPS_REAL_COPIADA_DE_VERCEL
```

Sustituir el argumento por el origen real completo, sin rutas ni parámetros. El verificador rechaza URLs inventadas por falta de respuesta, páginas de login, redirecciones a otro origen y sitios que no contienen la aplicación. Comprueba cabeceras del documento, crossOriginIsolated, SAB, WASM compartido, manifiesto, seis rutas/MIME/caché, tamaños anunciados cuando Content-Length es comparable y una búsqueda real a profundidad 8. **Exige Full NNUE multihilo y una mejor jugada legal validada por Chessops; Lite no hace pasar esta prueba.** Guarda capturas y report.json en test-results/deployment, indicando si fue una prueba local o una publicación HTTPS.

Para ensayar el build local:

```powershell
npm.cmd run build
$env:PLAYWRIGHT_CHANNEL='chrome'
npm.cmd run deploy:verify -- http://127.0.0.1:4175 --local
```

El script inicia y cierra vite preview. Un resultado local mantiene `published: false`. No proporciona una URL de publicación. El script no compra, crea proyectos ni publica nada; únicamente verifica el origen indicado.

## Si Vercel rechaza realmente Full

Conservar el error exacto del build o CDN. No cambiar automáticamente el motor predeterminado a Lite ni dar por resuelto el despliegue porque la interfaz carga.

Cloudflare Pages admite 25 MiB por archivo. El build.js oficial de Stockfish.js ofrece `--split=6` y genera un cargador preparado para las partes WASM. Con unos 99 MB serían aproximadamente 16,6 MB por parte, pero hay que medir el resultado real. No basta cortar el WASM de npm: el número de partes se incorpora al cargador durante el enlace y el cargador monolítico no las reconocerá.

Ruta técnica investigada, aún no implementada ni verificada: compilar la revisión exacta de Stockfish.js con la versión de Emscripten indicada por su README (6.0.9), usando `node build.js --split=6` para Full multihilo y el equivalente `--single-threaded --split=6` para Full single; conservar los scripts oficiales, nombres generados, redes NNUE y fuentes. Medir que cada artefacto sea ≤26.214.400 bytes, adaptar manifiesto y comprobaciones HEAD a todas las partes y verificar el protocolo real antes de publicar. Configurar COOP/COEP y caché en un archivo `_headers` de Pages. No implementar un cargador propio ni usar R2 de pago como sustitución. La condición de activar esta alternativa aún no se cumple: no hay un rechazo real de Vercel observado.

## Fuentes y licencias

Mantener público el repositorio de esta versión bajo GPL-3.0-or-later y conservar LICENSE, avisos, CSS/SVG originales y package-lock.json. Stockfish incluye Copying.txt junto a sus binarios. El código fuente del motor se identifica con [v19.0.2](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2), revisión abreviada 6ab3d63. Un enlace a master no sustituye la revisión correspondiente. Las instrucciones de reconstrucción y redes deben conservarse; el inventario y los pendientes exactos se detallan en THIRD_PARTY_NOTICES.md. La configuración de hosting no constituye una auditoría legal completa ni una reconstrucción del motor.

Fuentes oficiales consultadas:

- [Límites Vercel](https://vercel.com/docs/limits), apartado Static file uploads y Files.
- [Builds](https://vercel.com/docs/builds).
- [Hobby](https://vercel.com/docs/plans/hobby) y [planes](https://vercel.com/docs/plans).
- [Integración GitHub](https://vercel.com/docs/git/vercel-for-github).
- [vercel.json](https://vercel.com/docs/project-configuration/vercel-json).
- [Cache-Control](https://vercel.com/docs/caching/cache-control-headers).
- [Versiones Node](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).
- [Cloudflare Pages: límites](https://developers.cloudflare.com/pages/platform/limits/).
- [Stockfish.js build.js oficial](https://github.com/nmrugg/stockfish.js/blob/master/build.js) y README del paquete 19.0.2 instalado: flag split y versión Emscripten. El código consultado incorpora enginePartsCount en los flags de enlace.
