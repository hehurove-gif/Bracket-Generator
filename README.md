# Bracket

Generador de brackets de torneo **sin cuentas**: pega la lista de jugadores, ajusta el seeding, simula cómo quedaría y reporta marcadores. Todo se guarda en el navegador; nada se sube a ningún servidor.

Hecho con React, Vite y Tailwind CSS. Parte de las herramientas gratuitas de Hetor (`hetor.dev/tools/bracket`).

## Qué hace

- **4 formatos** que se eligen al crear el torneo: eliminación simple (con BYEs y 3er lugar opcional), doble eliminación (winners/losers, gran final con reset opcional), round robin (ida y vuelta opcional) y suizo (rondas automáticas, sin revanchas, Buchholz de desempate).
- **Seeding**: orden manual (arrastrar o flechas), aleatorio, A–Z o invertido, con vista previa en vivo del bracket.
- **Simular**: prueba cómo terminaría el torneo con tu seeding (con control de "sorpresas") antes de crearlo, o simula lo que falta de un torneo en curso y decide si conservarlo o descartarlo.
- **Series (Bo) por etapa**: rondas iniciales al mejor de 3 y rondas avanzadas al mejor de 5 (por defecto), con opción de Bo7; tú eliges desde qué ronda empiezan las "avanzadas" (cuartos, semis o final). Grand Finals, reset y 3er lugar siempre son avanzadas. Cada partido muestra su Bo.
- **Marcadores**: empates en round robin/suizo. Si corriges un resultado, lo que dependía de él se reinicia solo.
- **Arrastrar nombres**: en eliminación simple/doble, activa «✥ Mover jugadores» en la barra del bracket y arrastra a un jugador (desde cualquier ronda donde aparezca) sobre otro (o sobre un lugar de BYE) para intercambiarlos y adaptar el bracket a mano. Está apagado por defecto para que el lienzo siempre se pueda mover desde cualquier punto. Con ratón empieza al mover; en táctil, con pulsación larga. Esc, clic derecho o soltar fuera de un destino cancelan. Si el cambio borra resultados pide confirmación y se puede deshacer. En la vista previa de la configuración intercambia los seeds. Los cambios se conservan al compartir/exportar.
- **Llamados (banderitas)**: en el marcador, «Llamar» a un jugador que no se presenta suma una banderita en su fila; al 3.er llamado queda descalificado (DQ, con confirmación) y su rival avanza. «−» quita una banderita por error y «Reincorporar» revierte el DQ. Se guarda y viaja en el enlace.
- **Iniciar match**: botón «▶ Iniciar» en cada partido listo (o «▶ Iniciar match» en el marcador) para marcarlo como «en juego»; el marcador muestra un cronómetro y se puede cancelar el inicio. Puede haber varios partidos en juego a la vez, se guarda y viaja en el enlace.
- **Editar el torneo**: botón "✎ Editar torneo" para volver a la configuración (seeding, acomodo manual, jugadores, formato, Bo) sin empezar de cero; agregar a alguien olvidado es escribir el nombre y Enter. Si ya hay resultados, avisa que se reinician.
- **DQ**: descalifica a un jugador desde el marcador o desde "👥 Jugadores / DQ". Pierde por forfeit todos sus partidos pendientes (los ya jugados se conservan) y se puede reincorporar.
- **Grand Finals y reset**: en doble eliminación, final con reset opcional; el reset solo se juega si gana el finalista de losers.
- **Bracket movible**: arrastrar, zoom con rueda o pellizco, ajustar a pantalla, pantalla completa y resaltado del camino de un jugador.
- **Compartir**: enlace (el torneo viaja dentro del `#`, comprimido) o archivo `.json`.

## Identidad visual

Paleta y tipografías de KOA eSports: fondo `#0a0a0d`, dorado `#feba17` para acciones y matches por jugar, rojo `#ef2b2b` para «en juego» y DQ, Barlow Condensed en títulos e Inter en el cuerpo (empaquetadas con `@fontsource`, sin CDN). Los tokens viven en `tailwind.config.js` y `src/index.css`.

## Celulares

El lienzo no selecciona texto al desplazarse (ratón o dedo). En pantallas angostas el bracket abre con zoom mínimo de 70 % para que los nombres se lean; «Ajustar» muestra todo. Los campos usan 16 px (sin zoom de iOS) y, en pantallas táctiles, los botones miden al menos 40 px.

## Desarrollo

```bash
npm install
npm run dev
npm test        # motor de torneos, enlaces y layout
npm run test:ui # interfaz en Chrome headless (ver tests/PLAN-DE-PRUEBAS.md)
npm run build
```

La lógica vive en `src/lib/engine.js` (sin UI, con pruebas en `tests/`).

## Deploy en Cloudflare

El Worker se publica en `hetor.dev/tools/bracket/` y tiene también su URL `workers.dev`. `wrangler.jsonc` configura la ruta y el fallback de la SPA; despliega con `npx wrangler deploy` después de ejecutar `npm run build`.

## hetor.dev/tools/bracket

`wrangler.jsonc` publica la app en `https://hetor.dev/tools/bracket/` y la mantiene en su URL `workers.dev`. `worker.js` quita el prefijo antes de buscar cada archivo. No requiere variables ni cambios en el panel (Deploy command: `npx wrangler deploy`).

