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

### Resultado de la última ejecución

## Resultado de la última ejecución

- Fase 1: `npm test` 67/67 · `npm run test:ui` 13/13 (verificado además que F1-UI-02 reproduce el bug en el código anterior).
