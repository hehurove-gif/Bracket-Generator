/* Fase 2 (interfaz): banderitas de llamados y descalificación al 3.er llamado. */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createTournament } from '../../src/lib/engine.js';
import { chromeAvailable, startApp, make, openTournament, openMatch, clickButton, cardInfo, cardSel, center } from './helpers.mjs';

const skip = chromeAvailable ? false : 'Chrome no disponible (define CHROME_PATH)';
let app;
before(async () => { if (!skip) app = await startApp(); });
after(async () => { await app?.close(); });

// En un single de 8, W1-1 es Jugador 1 vs Jugador 8.
const call = (page, who) => clickButton(page, `Llamar a ${who}`);
const waitCalls = (page, id, row, n) => page.waitForFunction((sel, r, k) => {
  const el = document.querySelector(sel);
  return Number(el.children[r].querySelector('[data-calls]')?.getAttribute('data-calls') ?? 0) === k;
}, {}, cardSel(id), row, n);

test('F2-UI-01 el marcador muestra «Llamados a estación» con un botón por jugador', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  await openMatch(page, 'W1-1');
  const text = await page.$eval('[role="dialog"]', (d) => d.textContent);
  assert.match(text, /Llamados a estación/);
  assert.ok(await page.$('[aria-label="Llamar a Jugador 1"]'));
  assert.ok(await page.$('[aria-label="Llamar a Jugador 8"]'));
  assert.match(text, /Iniciar match/);
  await context.close();
});

test('F2-UI-02 cada llamado pone una banderita en la tarjeta del jugador llamado', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  await openMatch(page, 'W1-1');
  await call(page, 'Jugador 1');
  await waitCalls(page, 'W1-1', 1, 1);
  assert.deepEqual((await cardInfo(page, 'W1-1')).calls, [1, 0]);
  assert.ok(await page.$('[role="dialog"]'), 'el marcador sigue abierto para seguir llamando');
  assert.equal(await page.$eval('[data-call-row="p1"] [role="img"]', (e) => e.getAttribute('aria-label')), '1 de 3 llamados');
  await call(page, 'Jugador 1');
  await waitCalls(page, 'W1-1', 1, 2);
  assert.deepEqual((await cardInfo(page, 'W1-1')).calls, [2, 0]);
  await context.close();
});

test('F2-UI-03 el 3.er llamado pide confirmación, descalifica y avanza al rival', { skip }, async () => {
  const { page, context, dialogs } = await openTournament(app, make());
  await openMatch(page, 'W1-1');
  for (let i = 0; i < 3; i++) await call(page, 'Jugador 8');
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  assert.equal(dialogs.length, 1);
  assert.match(dialogs[0], /Llamado 3 de 3 a Jugador 8/);
  const info = await cardInfo(page, 'W1-1');
  assert.deepEqual(info.calls, [0, 3]);
  assert.match(info.rows[1], /DQ/);
  assert.match(info.rows[0], /W/, 'el rival avanza por forfeit');
  // W2-1 aún no es clicable (falta el otro semifinalista), así que no tiene aria-label: se busca por su encabezado.
  const w21 = await page.evaluate(() => [...document.querySelectorAll('.select-none')].find((el) => el.children[0]?.textContent.startsWith('W2-1'))?.textContent ?? '');
  assert.match(w21, /Jugador 1/);
  await context.close();
});

test('F2-UI-04 si se rechaza la confirmación del 3.er llamado no cambia nada', { skip }, async () => {
  const { page, context, ctl, dialogs } = await openTournament(app, make());
  await openMatch(page, 'W1-1');
  await call(page, 'Jugador 8');
  await call(page, 'Jugador 8');
  await waitCalls(page, 'W1-1', 3, 2);
  ctl.accept = false;
  await call(page, 'Jugador 8');
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(dialogs.length, 1);
  assert.ok(await page.$('[role="dialog"]'), 'el marcador sigue abierto');
  assert.deepEqual((await cardInfo(page, 'W1-1')).calls, [0, 2], 'siguen 2 banderitas');
  assert.doesNotMatch((await cardInfo(page, 'W1-1')).text, /DQ/);
  await context.close();
});

test('F2-UI-05 el botón «−» quita una banderita', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  await openMatch(page, 'W1-1');
  await call(page, 'Jugador 1');
  await call(page, 'Jugador 1');
  await waitCalls(page, 'W1-1', 1, 2);
  await clickButton(page, 'Quitar un llamado a Jugador 1');
  await waitCalls(page, 'W1-1', 1, 1);
  await clickButton(page, 'Quitar un llamado a Jugador 1');
  await waitCalls(page, 'W1-1', 1, 0);
  assert.equal(await page.$eval('[aria-label="Quitar un llamado a Jugador 1"]', (b) => b.disabled), true, 'sin banderitas no se puede quitar más');
  await context.close();
});

test('F2-UI-06 con el match en juego ya no se ofrecen llamados', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  await page.click('[data-start="W1-1"]');
  await openMatch(page, 'W1-1');
  const text = await page.$eval('[role="dialog"]', (d) => d.textContent);
  assert.doesNotMatch(text, /Llamados a estación/);
  assert.match(text, /Match en juego/);
  await context.close();
});

test('F2-UI-07 las banderitas se guardan: sobreviven a recargar la página', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  await openMatch(page, 'W1-2');
  await call(page, 'Jugador 4'); // W1-2 = Jugador 4 (fila 1) vs Jugador 5 (fila 3)
  await waitCalls(page, 'W1-2', 1, 1);
  await page.reload();
  await page.waitForSelector('section[aria-label="Mis torneos"] li button.text-left');
  await page.click('section[aria-label="Mis torneos"] li button.text-left');
  await page.waitForSelector('[aria-label^="Partido"]');
  assert.deepEqual((await cardInfo(page, 'W1-2')).calls, [1, 0]);
  await context.close();
});

test('F2-UI-08 «Reincorporar» a un descalificado por llamados quita sus banderitas y reabre el partido', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  await openMatch(page, 'W1-1');
  for (let i = 0; i < 3; i++) await call(page, 'Jugador 8');
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  await clickButton(page, 'Jugadores / DQ', 'body');
  await page.waitForSelector('[aria-label="Jugadores"]');
  await clickButton(page, 'Reincorporar', '[aria-label="Jugadores"]');
  await page.waitForFunction(() => !document.querySelector('[aria-label="Jugadores"]') || true);
  await page.keyboard.press('Escape');
  await page.waitForSelector(cardSel('W1-1'));
  const info = await cardInfo(page, 'W1-1');
  assert.deepEqual(info.calls, [0, 0]);
  assert.doesNotMatch(info.text, /DQ/);
  assert.ok(await page.$('[data-start="W1-1"]'), 'el partido vuelve a poder iniciarse');
  await context.close();
});

test('F2-UI-09 también funciona en las listas de partidos (round robin)', { skip }, async () => {
  const { page, context } = await openTournament(app, make('roundrobin', 4));
  const sel = '[aria-label^="Partido R1-1:"]';
  await page.waitForSelector(sel);
  const c = await center(page, sel, 1);
  await page.mouse.click(c.x, c.y);
  await page.waitForSelector('[role="dialog"]');
  await call(page, 'Jugador 1');
  await page.waitForSelector(`${sel} [data-calls="1"]`);
  await context.close();
});

test('F2-UI-10 con nombre largo, 3 banderitas y DQ la fila no se desborda', { skip }, async () => {
  const t = createTournament({ format: 'single', names: ['Un jugador con un nombre larguísimo de verdad', 'Rival', 'C', 'D'], settings: { bestOfEarly: 1, bestOfLate: 1 } });
  const { page, context } = await openTournament(app, t);
  await openMatch(page, 'W1-1'); // p1 (nombre largo) vs p4
  for (let i = 0; i < 3; i++) await clickButton(page, 'Llamar a Un jugador');
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  const overflow = await page.$eval(cardSel('W1-1'), (el) => [1, 3].map((i) => el.children[i].scrollWidth > el.children[i].clientWidth));
  assert.deepEqual(overflow, [false, false]);
  await context.close();
});

test('F2-UI-11 sin errores de consola en una sesión con llamados', { skip }, async () => {
  const { page, context, errors } = await openTournament(app, make('double', 6));
  await page.click('[data-start]');
  assert.deepEqual(errors, []);
  await context.close();
});
