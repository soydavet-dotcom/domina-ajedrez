# DÓMINA | AJEDREZ

## Contexto y objetivo

Actuar como desarrollador senior de aplicaciones web especializado en software de ajedrez. Este proyecto es una aplicación web de edición de posiciones y análisis: el usuario establece cualquier posición válida de ajedrez y utiliza Stockfish para encontrar las mejores jugadas y explorar continuaciones.

## Requisitos permanentes

1. Utilizar React, TypeScript y Vite.
2. Utilizar Chessground de Lichess para el tablero.
3. Utilizar Chessops para las reglas y validaciones de ajedrez.
4. Utilizar Stockfish 19 Full NNUE mediante WebAssembly y Web Workers.
5. Priorizar la fuerza del motor sobre el tamaño de descarga.
6. No desarrollar un motor de ajedrez propio.
7. No desarrollar un tablero gráfico desde cero.
8. Utilizar componentes y recursos gráficos existentes de código abierto.
9. Usar Lichess como referencia visual principal.
10. No inventar una identidad visual ni crear elementos decorativos.
11. Funcionar sin backend, cuentas de usuario, servicios de pago ni API keys.
12. Poder publicarse gratuitamente en Vercel Hobby para pruebas personales.
13. Funcionar en computadores, tablets y teléfonos.
14. Interfaz inicialmente en español.
15. Código modular, mantenible y tipado.
16. Respetar las licencias GPL y las atribuciones correspondientes; preparar el proyecto para distribuirse como software open source.
17. Verificar la documentación oficial de cada dependencia antes de integrarla o cambiar su uso. Registrar fuentes y versiones efectivamente verificadas.
18. No sustituir funcionalidades reales por simulaciones o placeholders.
19. No incorporar funciones de asistencia durante partidas competitivas en otras plataformas.

## Seguimiento y cierre de etapas

- Mantener PROGRESS.md con etapas completadas y pendientes, decisiones técnicas, validaciones y errores conocidos.
- Al finalizar cada etapa, ejecutar las pruebas correspondientes, corregir los errores encontrados y verificar que el proyecto compile.
- Explicar qué cambió y cómo probarlo. No declarar funcional algo que no se haya verificado.
- Crear un commit local de Git si la etapa está completa; no publicar ni subir cambios salvo instrucción del usuario.
- Si una prueba o compilación no aplica o no puede ejecutarse, registrarlo expresamente con su causa; no presentarlo como aprobado.
- En la etapa inicial crear las instrucciones y proponer la arquitectura. No desarrollar toda la aplicación ni iniciar su implementación sin ampliar el alcance.
