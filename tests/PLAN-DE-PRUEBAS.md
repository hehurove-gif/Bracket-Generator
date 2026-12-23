# Plan de pruebas

Cada fase añade sus casos aquí. **Al terminar una fase se vuelve a ejecutar el plan completo de las anteriores** (no se rehace uno nuevo) para asegurar que nada se rompió.

```bash
npm test          # motor, guardado y enlaces (node --test, sin navegador)
npm run test:ui   # interfaz real: compila y controla Chrome headless (puppeteer-core)
npm run test:all  # las dos
```

`test:ui` necesita Chrome en `/usr/bin/google-chrome` (o la variable `CHROME_PATH`); si no existe, las pruebas se omiten con aviso.

---

## Fase 1 — Lienzo siempre movible + «Iniciar match»

Problema original: cada fila de jugador era «agarrable» siempre, así que arrastrar el lienzo desde encima de una tarjeta (casi toda la pantalla) empezaba un arrastre de nombre, mostraba el chip y bloqueaba el movimiento hasta soltar. Corrección: el arrastre de nombres es un modo opt-in («✥ Mover jugadores», apagado por defecto) con cancelación por Esc, clic derecho, soltar fuera de un destino o perder el foco.

### Automatizadas — motor (`tests/live.test.js`)

| ID | Qué verifica |
|---|---|
| F1-01 | `startMatch` marca un partido listo como en juego (jugadores + hora) sin mutar el original |
| F1-02 | Solo se inicia un partido listo y no iniciado (no pendiente, inexistente, ya iniciado, terminado ni BYE) |
| F1-03 | Varios partidos pueden estar en juego a la vez |
| F1-04 | `stopMatch` cancela el inicio; es inofensivo si no estaba en juego |
| F1-05 | Al decidirse el partido deja de estar en juego |
| F1-06 | Un marcador parcial (Bo3 1-0) no lo saca de «en juego» |
| F1-07 | Si cambian los jugadores (intercambio de lugares) deja de estar en juego |
| F1-08 | Un DQ lo decide por forfeit y deja de estar en juego |
| F1-09 | Reiniciar el torneo y borrar el resultado limpian «en juego» |
| F1-10 | Torneos guardados sin el campo `live` siguen resolviendo |
| F1-11 | «En juego» viaja en el formato compacto y se restaura |
| F1-12 | Sin partidos en juego el formato compacto no cambia (enlaces anteriores iguales) |
| F1-13 | Datos inválidos en `l` se ignoran sin romper la carga |
| F1-14 | «En juego» sobrevive al ciclo completo de enlace compartido |
| F1-15 | Round robin y suizo también permiten iniciar partidos |

### Automatizadas — interfaz (`tests/ui/fase1.ui.mjs`)

| ID | Qué verifica |
|---|---|
| F1-UI-01 | El modo «Mover jugadores» está apagado por defecto (ninguna fila agarrable) |
| F1-UI-02 | **Bug original:** con el modo apagado, arrastrar desde una tarjeta mueve el lienzo y no agarra al jugador |
| F1-UI-03 | Modo activo: arrastrar un nombre sobre otro los intercambia |
| F1-UI-04 | Esc cancela el arrastre y luego el lienzo se mueve desde el fondo |
| F1-UI-05 | Soltar fuera de cualquier destino cancela sin cambios |
| F1-UI-06 | Clic derecho durante el arrastre lo cancela |
| F1-UI-07 | Apagar el modo devuelve el movimiento desde las tarjetas |
| F1-UI-08 | Clic sin arrastrar en una tarjeta abre el marcador |
| F1-UI-09 | «▶ Iniciar» en la tarjeta pone el partido en juego sin abrir el marcador |
| F1-UI-10 | Desde el marcador se inicia y cancela el inicio, con cronómetro |
| F1-UI-11 | «En juego» se guarda: sobrevive a recargar |
| F1-UI-12 | Guardar el marcador de un partido en juego lo termina |
| F1-UI-13 | Sin errores de consola en una sesión de uso |

### Manuales (no automatizadas)

| ID | Qué verificar |
|---|---|
| F1-M-01 | En un celular/tableta real, con «Mover jugadores» activo: pulsación larga sobre un nombre lo arrastra; con el modo apagado, el dedo mueve el lienzo desde cualquier punto |
| F1-M-02 | En pantalla completa el botón «Mover jugadores» sigue visible en la barra |

### Fase 2 — Banderitas de llamados (3 llamados = DQ)

Regla: en un partido listo y sin iniciar, cada «Llamar» a un jugador suma una banderita (🚩) en su fila. Al 3.er llamado sin presentarse queda descalificado (DQ): pierde ese partido por forfeit y los que le falten, y el rival avanza. El 3.er llamado pide confirmación; «−» quita una banderita por error; «Reincorporar» revierte el DQ y borra sus banderitas.

### Automatizadas — motor (`tests/calls.test.js`)

| ID | Qué verifica |
|---|---|
| F2-01 | Cada llamado suma una banderita solo al jugador llamado; con 2 no hay DQ |
| F2-02 | El 3.er llamado descalifica: forfeit, rival avanza y las 3 banderitas quedan visibles |
| F2-03 | `CALLS_TO_DQ` es 3 |
| F2-04 | No se llama a quien no está en el partido, no existe, ni en partidos pendientes |
| F2-05 | No se llama en partidos terminados, con BYE ni ya en juego |
| F2-06 | Tras el DQ el partido ya no admite más llamados |
| F2-07 | `uncallPlayer` quita una banderita (mínimo 0) y no aplica a un partido ya perdido |
| F2-08 | Reincorporar reinicia banderitas y reabre el partido |
| F2-09 | Si cambian los jugadores del partido, los llamados se reinician |
| F2-10 | Si el partido termina por marcador, las banderitas desaparecen |
| F2-11 | Reiniciar el torneo borra los llamados |
| F2-12 | Formato compacto: sin llamados no cambia (enlaces anteriores iguales); con llamados viaja y se restaura |
| F2-13 | Un DQ por llamados sobrevive a guardar/restaurar |
| F2-14 | Datos inválidos en `c` se ignoran sin romper la carga |
| F2-15 | Un contador mayor a 3 en un archivo se limita a 3 |
| F2-16 | Los llamados sobreviven al enlace compartido |
| F2-17 | Torneos guardados sin el campo `calls` siguen resolviendo |
| F2-18 | Round robin y suizo: el 3.er llamado descalifica |
| F2-19 | No muta el torneo recibido |

### Automatizadas — interfaz (`tests/ui/fase2.ui.mjs`)

| ID | Qué verifica |
|---|---|
| F2-UI-01 | El marcador muestra «Llamados a estación» con un botón por jugador |
| F2-UI-02 | Cada llamado pone una banderita en la tarjeta del jugador llamado |
| F2-UI-03 | El 3.er llamado pide confirmación, descalifica y avanza al rival |
| F2-UI-04 | Si se rechaza la confirmación no cambia nada |
| F2-UI-05 | El botón «−» quita una banderita (y se deshabilita en 0) |
| F2-UI-06 | Con el match en juego ya no se ofrecen llamados |
| F2-UI-07 | Las banderitas se guardan: sobreviven a recargar |
| F2-UI-08 | «Reincorporar» quita banderitas y el partido vuelve a poder iniciarse |
| F2-UI-09 | Funciona también en listas de partidos (round robin) |
| F2-UI-10 | Nombre largo + 3 banderitas + DQ: la fila no se desborda |
| F2-UI-11 | Sin errores de consola |

### Manuales

| ID | Qué verificar |
|---|---|
| F2-M-01 | En celular, los botones «Llamar» y «−» del marcador se pulsan cómodamente |

## Fase 3 — Paleta y tipografía KOA

Fuente de los tokens: `css/style.css` de KOA eSports (`--void #0a0a0d`, `--panel #131318`, `--ink #f4f3ef`, `--ember #feba17`, `--blaze #ef2b2b`, gradiente flame; Barlow Condensed + Inter). Tailwind remapea `slate`→neutros KOA, `cyan`/`amber`→dorado, `red`→blaze, `violet`→naranja flame.

### Automatizadas — motor (`tests/palette.test.js`)

| ID | Qué verifica |
|---|---|
| F3-01 | Superficies y tinta = tokens KOA |
| F3-02 | Acento dorado (`--ember`) y rojo (`--blaze`) |
| F3-03 | Texto con contraste AA (4.5:1) sobre las superficies |
| F3-04 | Botón principal (negro sobre dorado) con contraste AA |
| F3-05 | Barlow Condensed (títulos) e Inter (cuerpo) |
| F3-06 | No quedan colores de la paleta anterior fuera de Tailwind |
| F3-07 | `theme-color` del navegador = fondo KOA |
| F3-08 | Sin emojis en la interfaz: los iconos son SVG planos (`src/components/Icon.jsx`) |

### Automatizadas — interfaz (`tests/ui/fase3.ui.mjs`)

| ID | Qué verifica |
|---|---|
| F3-UI-01 | Inicio: fondo KOA, títulos en Barlow Condensed, botón principal dorado |
| F3-UI-02 | Las fuentes se cargan de verdad, empaquetadas y sin recursos externos |
| F3-UI-03 | «Por jugar» dorado y «en juego» rojo (también al pasar el ratón) |
| F3-UI-04 | Marcador: título KOA, acción dorada, DQ en rojo |
| F3-UI-05 | El camino resaltado de un jugador se dibuja en dorado |
| F3-UI-06 | Sin errores de consola con la nueva paleta |

### Manuales

| ID | Qué verificar |
|---|---|
| F3-M-01 | Revisión visual de inicio, bracket y marcador en celular y escritorio |
| F3-M-03 | Los iconos planos (dado, jugadores, enlace, descargar, lápiz, medallas) se ven nítidos y del color del botón |
| F3-M-02 | Los colores por jugador (arcoíris funcional) siguen distinguiéndose sobre el fondo oscuro |

## Fase 4 — Desplazamiento sin selecciones falsas (`tests/ui/fase4.ui.mjs`)

Criterio: moverse por el bracket (ratón o dedo) nunca deja texto seleccionado, nombres «en el aire», marcadores abiertos por error ni un paneo pegado.

| ID | Qué verifica |
|---|---|
| F4-UI-01 | Ratón: arrastrar desde un nombre mueve el lienzo sin seleccionar ni levantar nada |
| F4-UI-02 | Ratón: arrastrar desde el fondo y salirse del lienzo (sobre títulos y botones) no selecciona texto |
| F4-UI-03 | Doble y triple clic en fondo, tarjeta y etiqueta de ronda no seleccionan texto |
| F4-UI-04 | Nada dentro del lienzo es seleccionable (`user-select: none`) |
| F4-UI-05 | Un arrastre largo no abre el marcador al soltar; un clic con temblor mínimo sí |
| F4-UI-06 | Soltar el botón fuera del lienzo no deja el paneo pegado |
| F4-UI-07 | Clic derecho/central no panea, no selecciona ni abre nada |
| F4-UI-08 | La rueda sobre el lienzo hace zoom y no desplaza la página |
| F4-UI-09 | Tacto: deslizar desde un nombre mueve el lienzo (sin selección, chip ni scroll de página) |
| F4-UI-10 | Tacto: pulsación larga sin «Mover jugadores» no levanta el nombre ni selecciona |
| F4-UI-11 | Tacto con «Mover jugadores»: deslizar rápido panea; solo la pulsación larga levanta el nombre |
| F4-UI-12 | Tacto: un toque abre el marcador; deslizar sobre la tarjeta no |
| F4-UI-13 | Tacto: pellizco hace zoom sin abrir marcadores ni seleccionar |
| F4-UI-14 | Doble toque sobre el lienzo no hace zoom de página ni selecciona |

Defecto encontrado y corregido: `select-none` solo estaba en las tarjetas; arrastrar desde el fondo hacia fuera del lienzo o hacer triple clic seleccionaba texto de la página (F4-UI-02/03/04).

## Fase 5 — CSS en celulares (`tests/ui/fase5.ui.mjs`)

Viewports (con tacto y escala real): 320×568, 360×640, 375×667, 390×844, 393×852, 412×915, 430×932; horizontal: 568×320, 667×375, 852×393.

| ID | Qué verifica (por cada tamaño) |
|---|---|
| F5-UI inicio | Sin scroll horizontal, título completo, objetivos táctiles ≥ 24 px, sin texto recortado |
| F5-UI nuevo torneo | Sin desborde; campos de ≥ 16 px (iOS no hace zoom al enfocar); objetivos ≥ 24 px; botón principal ≥ 40 px |
| F5-UI torneo | Single, doble, round robin y suizo: sin desborde, barra de acciones usable, lienzo ≥ 320 px de alto y dentro del ancho |
| F5-UI ventanas | Marcador y Jugadores caben, sin contenido recortado en horizontal, botones y «Cerrar» alcanzables |
| F5-UI horizontal | Sin desborde y marcador alcanzable con scroll en celular acostado |
| F5-UI legibilidad | Al abrir, los nombres miden ≥ 9 px reales; «Ajustar» muestra todo el bracket; en escritorio el ajuste no cambia |

Defectos encontrados y corregidos: campos de 14 px (zoom de iOS); botones DQ de 44×22 y enlace del pie de 32×15; casilla de «3er lugar» con área de 16 px; marcador sin altura máxima ni scroll en pantallas bajas; marcador con los dos contadores cortados a 360 px (ahora van apilados bajo 400 px); fila de llamados con el nombre truncado a 43 px a 320 px; zoom inicial de ~0.4× que dejaba los nombres en ~6 px (ahora mínimo 0.7× en pantallas angostas).

## Resultado de la última ejecución

- Fases 1 a 5 (planes anteriores re-ejecutados completos): `npm test` 94/94 · `npm run test:ui` 99/99.
