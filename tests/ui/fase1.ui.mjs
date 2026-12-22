/* Fase 1 (interfaz): lienzo siempre movible, modo «Mover jugadores», cancelaciones y botón «Iniciar match». */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromeAvailable, startApp, make, openTournament, cardSel, center, viewOf, dragMouse, namesIn, hasDragChip, emptySpot } from './helpers.mjs';

const skip = chromeAvailable ? false : 'Chrome no disponible (define CHROME_PATH)';
let app;
before(async () => { if (!skip) app = await startApp(); });
after(async () => { await app?.close(); });

const toggleSel = 'button[aria-pressed]';
const moved = (a, b) => Math.abs(a.x - b.x) > 20 || Math.abs(a.y - b.y) > 20;

test('F1-UI-01 el modo «Mover jugadores» está apagado por defecto', { skip }, async () => {
  const { page, context, errors } = await openTournament(app, make());
  assert.equal(await page.$eval(toggleSel, (b) => b.getAttribute('aria-pressed')), 'false');
  assert.equal(await page.$$eval('[data-player]', (n) => n.length), 0, 'ninguna fila es «agarrable»');
  assert.deepEqual(errors, []);
  await context.close();
});

test('F1-UI-02 con el modo apagado, arrastrar encima de una tarjeta mueve el lienzo y no agarra al jugador', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  const before = await viewOf(page);
  const namesBefore = await namesIn(page, 'W1-1');
  const from = await center(page, cardSel('W1-1'), 1); // sobre el nombre del jugador
  await dragMouse(page, from, { x: from.x + 90, y: from.y + 50 }, { release: false });
  assert.equal(await hasDragChip(page), false, 'no aparece el «chip» de arrastre');
  await page.mouse.up();
  assert.ok(moved(before, await viewOf(page)), 'el lienzo se desplazó');
  assert.deepEqual(await namesIn(page, 'W1-1'), namesBefore, 'nadie cambió de lugar');
  await context.close();
});

test('F1-UI-03 con el modo activo, arrastrar un nombre sobre otro los intercambia', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  const [a1] = await namesIn(page, 'W1-1');
  const [a2] = await namesIn(page, 'W1-2');
  await page.click(toggleSel);
  assert.equal(await page.$eval(toggleSel, (b) => b.getAttribute('aria-pressed')), 'true');
  const from = await center(page, cardSel('W1-1'), 1);
  const to = await center(page, cardSel('W1-2'), 1);
  await dragMouse(page, from, to, { release: false });
  assert.equal(await hasDragChip(page), true, 'aparece el chip mientras se arrastra');
  await page.mouse.up();
  assert.equal((await namesIn(page, 'W1-1'))[0], a2);
  assert.equal((await namesIn(page, 'W1-2'))[0], a1);
  assert.equal(await hasDragChip(page), false);
  await context.close();
});

test('F1-UI-04 Esc cancela el arrastre y la interfaz sigue respondiendo', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  const names = await namesIn(page, 'W1-1');
  await page.click(toggleSel);
  const from = await center(page, cardSel('W1-1'), 1);
  await dragMouse(page, from, { x: from.x + 60, y: from.y + 40 }, { release: false });
  assert.equal(await hasDragChip(page), true);
  await page.keyboard.press('Escape');
  assert.equal(await hasDragChip(page), false, 'el chip desaparece');
  await page.mouse.up();
  assert.deepEqual(await namesIn(page, 'W1-1'), names, 'no se intercambió nada');
  // Y se puede mover el lienzo desde el fondo.
  const before = await viewOf(page);
  const spot = await emptySpot(page);
  await dragMouse(page, spot, { x: spot.x - 80, y: spot.y - 40 });
  assert.ok(moved(before, await viewOf(page)));
  await context.close();
});

test('F1-UI-05 soltar un nombre fuera de cualquier destino cancela sin cambios', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  const names = await namesIn(page, 'W1-1');
  await page.click(toggleSel);
  const from = await center(page, cardSel('W1-1'), 1);
  const spot = await emptySpot(page);
  await dragMouse(page, from, spot);
  assert.equal(await hasDragChip(page), false);
  assert.deepEqual(await namesIn(page, 'W1-1'), names);
  await context.close();
});

test('F1-UI-06 clic derecho durante un arrastre lo cancela (nunca queda «agarrado»)', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  await page.click(toggleSel);
  const from = await center(page, cardSel('W1-1'), 1);
  await dragMouse(page, from, { x: from.x + 40, y: from.y + 30 }, { release: false });
  assert.equal(await hasDragChip(page), true);
  await page.evaluate(() => window.dispatchEvent(new Event('contextmenu')));
  assert.equal(await hasDragChip(page), false);
  await page.mouse.up();
  await context.close();
});

test('F1-UI-07 apagar el modo devuelve el movimiento del lienzo desde las tarjetas', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  await page.click(toggleSel);
  await page.click(toggleSel);
  assert.equal(await page.$eval(toggleSel, (b) => b.getAttribute('aria-pressed')), 'false');
  const before = await viewOf(page);
  const from = await center(page, cardSel('W1-3'), 3);
  await dragMouse(page, from, { x: from.x + 70, y: from.y + 70 });
  assert.ok(moved(before, await viewOf(page)));
  await context.close();
});

test('F1-UI-08 clic en una tarjeta (sin arrastrar) abre el marcador', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  const c = await center(page, cardSel('W1-1'), 1);
  await page.mouse.click(c.x, c.y);
  await page.waitForSelector('[role="dialog"]');
  assert.match(await page.$eval('[role="dialog"]', (d) => d.textContent), /Partido W1-1/);
  await context.close();
});

test('F1-UI-09 «▶ Iniciar» en la tarjeta pone el partido en juego sin abrir el marcador', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  const total = await page.$$eval('[data-start]', (n) => n.length);
  assert.equal(total, 4, 'los 4 partidos de primera ronda se pueden iniciar');
  await page.click('[data-start="W1-1"]');
  await page.waitForFunction(() => document.querySelector('[aria-label^="Partido W1-1:"]').textContent.includes('en juego'));
  assert.equal(await page.$('[role="dialog"]'), null, 'no se abrió el marcador');
  assert.equal(await page.$('[data-start="W1-1"]'), null, 'el botón ya no aparece en ese partido');
  assert.equal(await page.$$eval('[data-start]', (n) => n.length), 3, 'los demás conservan su botón');
  await context.close();
});

test('F1-UI-10 desde el marcador se inicia y se cancela el inicio, con cronómetro', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  const c = await center(page, cardSel('W1-2'), 1);
  await page.mouse.click(c.x, c.y);
  await page.waitForSelector('[role="dialog"]');
  const startBtn = await page.evaluateHandle(() => [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.includes('Iniciar match')));
  await startBtn.click();
  await page.waitForFunction(() => document.querySelector('[role="dialog"]').textContent.includes('Match en juego'));
  assert.match(await page.$eval('[role="dialog"] [role="status"]', (n) => n.textContent), /\d+:\d\d/);
  const stopBtn = await page.evaluateHandle(() => [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.includes('Cancelar inicio')));
  await stopBtn.click();
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]').textContent.includes('Match en juego'));
  await context.close();
});

test('F1-UI-11 «en juego» se guarda: sobrevive a recargar la página', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  await page.click('[data-start="W1-3"]');
  await page.waitForFunction(() => document.querySelector('[aria-label^="Partido W1-3:"]').textContent.includes('en juego'));
  await page.reload();
  await page.waitForSelector('section[aria-label="Mis torneos"] li button.text-left');
  await page.click('section[aria-label="Mis torneos"] li button.text-left');
  await page.waitForSelector('[aria-label^="Partido"]');
  assert.ok(await page.$eval('[aria-label^="Partido W1-3:"]', (el) => el.textContent.includes('en juego')));
  await context.close();
});

test('F1-UI-12 guardar el marcador de un partido en juego lo termina', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  await page.click('[data-start="W1-1"]');
  const c = await center(page, cardSel('W1-1'), 1);
  await page.mouse.click(c.x, c.y);
  await page.waitForSelector('[role="dialog"]');
  const winBtn = await page.evaluateHandle(() => [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.startsWith('Gana ')));
  await winBtn.click();
  const save = await page.evaluateHandle(() => [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.trim() === 'Guardar'));
  await save.click();
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  const text = await page.$eval('[aria-label^="Partido W1-1:"], div[class*="select-none"]', (el) => el.textContent);
  assert.doesNotMatch(text, /en juego/);
  await context.close();
});

test('F1-UI-13 sin errores de consola en una sesión completa de uso', { skip }, async () => {
  const { page, context, errors } = await openTournament(app, make('double', 6)); // W1-1 es BYE: se inicia el primero disponible
  await page.click('[data-start]');
  await page.click(toggleSel);
  await page.click(toggleSel);
  assert.deepEqual(errors, []);
  await context.close();
});
