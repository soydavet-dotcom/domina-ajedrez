# Licencias y código fuente correspondiente

Estado 1.0.0 (2026-12-13): el inventario de distribución vigente es [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md). [SOURCE_CODE.md](SOURCE_CODE.md), sources.lock.json y scripts/prepare-distribution.mjs completan la entrega de fuentes/redes junto al build. Los pendientes descritos abajo pertenecen al registro histórico de integración; la recompilación C++ sigue sin ejecutarse en este entorno.

El código original de DÓMINA | AJEDREZ se ofrece bajo GPL-3.0-or-later. LICENSE contiene el texto completo de GPLv3. Los componentes de terceros mantienen sus autores y licencias originales. La distribución combinada debe respetar GPL; no eliminar avisos ni presentar recursos de Lichess como propios.

## Dependencias directas instaladas

| Paquete                                     | Licencia declarada por el proyecto de origen                                 | Fuente                                                                       |
| ------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| @lichess-org/chessground                    | GPL-3.0-or-later                                                             | https://github.com/lichess-org/chessground                                   |
| chessops                                    | GPL-3.0-or-later                                                             | https://github.com/niklasf/chessops                                          |
| stockfish 19.0.2                            | GPL-3.0 para el paquete con motor; código auxiliar no motor MIT según README | https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2                  |
| react, react-dom                            | MIT                                                                          | https://github.com/facebook/react                                            |
| vite, @vitejs/plugin-react                  | MIT                                                                          | https://github.com/vitejs/vite y https://github.com/vitejs/vite-plugin-react |
| typescript                                  | Apache-2.0                                                                   | https://github.com/microsoft/TypeScript                                      |
| vitest                                      | MIT                                                                          | https://github.com/vitest-dev/vitest                                         |
| @playwright/test                            | Apache-2.0                                                                   | https://github.com/microsoft/playwright                                      |
| eslint, @eslint/js                          | MIT                                                                          | https://github.com/eslint/eslint                                             |
| typescript-eslint                           | MIT                                                                          | https://github.com/typescript-eslint/typescript-eslint                       |
| prettier                                    | MIT                                                                          | https://github.com/prettier/prettier                                         |
| eslint-config-prettier                      | MIT                                                                          | https://github.com/prettier/eslint-config-prettier                           |
| globals                                     | MIT                                                                          | https://github.com/sindresorhus/globals                                      |
| @types/node, @types/react, @types/react-dom | MIT                                                                          | https://github.com/DefinitelyTyped/DefinitelyTyped                           |

Este inventario es inicial. La instalación y package-lock.json ya están disponibles; sigue pendiente completar la auditoría de dependencias transitivas, autores y textos exactos. Antes de distribuir se deben contrastar todas las licencias con los paquetes realmente resueltos y conservar sus LICENSE/NOTICE. Las herramientas de desarrollo no se incluyen automáticamente en el bundle, pero sus avisos deben conservarse si se redistribuyen.

## Obligaciones de distribución

1. Publicar el código fuente de la aplicación combinada bajo GPL compatible, con LICENSE y avisos de copyright, e identificar modificaciones y fechas. Los archivos servidos al navegador son distribución de código.
2. Para cada versión distribuida, poner a disposición el código fuente correspondiente de los componentes GPL y del motor WASM exacto: revisión/tag identificado, fuentes C++, glue JS, parches, redes NNUE necesarias y scripts/instrucciones para generar e instalar los artefactos. Mantener también el código de la aplicación y los archivos de construcción, configuración y lockfile.
3. Preferir ofrecer junto a la descarga binaria un archivo de fuentes de esa misma versión, accesible sin coste y sin cuentas. Un enlace a master no identifica las fuentes de un binario ni garantiza su disponibilidad. Revisar las condiciones concretas de GPLv3 sección 6 para el método de entrega utilizado.
4. Conservar avisos y licencia del motor, de Chessground y Chessops; dar crédito a Nathan Rugg, al equipo de Stockfish, a los autores de Chessground/Lichess y Chessops según sus avisos originales. No atribuirse su autoría.
5. Revisar por separado licencia y procedencia de las redes NNUE y de cualquier juego de piezas, CSS, iconos o fuentes añadido. Los recursos gráficos seleccionados para esta etapa están documentados a continuación.
6. Para MIT, conservar copyright y permiso al redistribuir el código correspondiente. Para Apache-2.0, conservar licencia, avisos relevantes y NOTICE cuando exista, y señalar cambios. Verificar obligaciones de cada dependencia transitiva.

Stockfish v19.0.2 está identificado por la publicación oficial (revisión abreviada 6ab3d63). Aún falta descargar y archivar sus fuentes y redes exactas, conservar su Copying.txt/AUTHORS y comprobar la reconstrucción. El preparador de binarios no equivale a un paquete de fuentes correspondiente.

La integración de la etapa 6 utiliza sin modificar los pares JS/WASM Full multihilo, Full de un hilo y Lite de un hilo de stockfish@19.0.2. Lite se admite solo como reserva explícita tras fallar ambas variantes Full, según la instrucción actual del proyecto. El preparador copia Copying.txt del paquete a public/engine/Copying.txt y lo incluye en dist. El motor y sus redes mantienen las obligaciones GPL independientemente de la variante. No se ha reconstruido el motor ni se declara completo el archivo de fuentes correspondiente; ver ENGINE.md para artefactos, versión, hashes y pruebas reales.

No se declara completa la preparación de una distribución pública hasta resolver estos pendientes. El repositorio y su documentación dejan explícito el trabajo restante.

## Recursos de la estructura visual

- Se importan sin modificar assets/chessground.base.css, assets/chessground.brown.css y assets/chessground.cburnett.css desde @lichess-org/chessground 10.5.0. Son las tres hojas que utiliza el ejemplo oficial demo.html. La licencia declarada del paquete Chessground es GPL-3.0-or-later; conservar su LICENSE y autores con las fuentes distribuidas.
- Piezas Cburnett: autor Colin M. L. Burnett. La tabla oficial de excepciones de Lila identifica public/piece/cburnett bajo GPLv2 o posterior. Se conserva atribución visible; GPLv3 es una opción compatible de esa licencia. Las figuras provienen de la hoja oficial de Chessground, sin dibujos propios ni modificación de sus SVG.
- Se utiliza el tema brown incluido en Chessground, no imágenes de tablero descargadas de Lila. Las imágenes de tablero de Lila tienen su propia declaración AGPL y no se incorporan aquí.
- No se usan logotipos, iconos de marca ni fuentes de Lichess/Chess.com. El CSS de composición es propio y toma las páginas de análisis y editor únicamente como referencia visual.
- Los tres recursos CSS del paquete instalado se han cargado y comprobado en navegador. Antes de distribuir, conservar sus archivos fuente de CSS/SVG, avisos y licencia como parte del código fuente correspondiente.

Fuentes revisadas el 2026-12-12:

- https://github.com/lichess-org/chessground/blob/master/demo.html
- https://github.com/lichess-org/chessground
- https://github.com/lichess-org/lila/blob/master/COPYING.md (excepción Cburnett)
- https://lichess.org/analysis
- https://lichess.org/editor

### Herramientas de QA (solo desarrollo)

- @axe-core/playwright 4.14.1 y axe-core 4.14.1: MPL-2.0, verificados en los package.json y LICENSE instalados. Herramientas de accesibilidad usadas exclusivamente por Playwright; no se incluyen en el bundle público. Fuente: https://github.com/dequelabs/axe-core-npm y https://github.com/dequelabs/axe-core . Si se redistribuyen estas herramientas, conservar sus avisos y licencia MPL; las modificaciones a sus archivos cubiertos exigirían ofrecer el código correspondiente. No se modificaron los paquetes. package-lock.json fija las versiones de QA.
