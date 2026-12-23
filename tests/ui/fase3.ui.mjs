/* Fase 3 (interfaz): la paleta y las tipografías de KOA realmente se aplican en la página renderizada. */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromeAvailable, startApp, make, openTournament, openMatch, cardSel } from './helpers.mjs';

const skip = chromeAvailable ? false : 'Chrome no disponible (define CHROME_PATH)';
let app;
before(async () => { if (!skip) app = await startApp(); });
after(async () => { await app?.close(); });

const css = (page, sel, prop) => page.$eval(sel, (el, p) => getComputedStyle(el)[p], prop);

test('F3-UI-01 inicio: fondo KOA, título en Barlow Condensed y botón principal dorado', { skip }, async () => {
  const context = await app.browser.createBrowserContext();
  const page = await context.newPage();
  await page.goto(app.url);
  await page.waitForSelector('h1');
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await css(page, 'html', 'backgroundColor'), 'rgb(10, 10, 13)');
  assert.match(await css(page, 'h1', 'fontFamily'), /Barlow Condensed/);
  assert.equal(await css(page, 'h1', 'textTransform'), 'uppercase');
  assert.equal(await css(page, '.btn-primary', 'backgroundColor'), 'rgb(254, 186, 23)');
  assert.equal(await css(page, '.btn-primary', 'color'), 'rgb(10, 10, 13)');
  assert.match(await css(page, 'body', 'fontFamily'), /Inter/);
  await context.close();
});

test('F3-UI-02 las fuentes de KOA se cargan de verdad (empaquetadas, sin CDN)', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return { barlow: document.fonts.check('700 16px "Barlow Condensed"'), inter: document.fonts.check('16px "Inter Variable"') };
  });
  assert.deepEqual(loaded, { barlow: true, inter: true });
  const external = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => !n.startsWith(location.origin)));
  assert.deepEqual(external, [], 'ningún recurso externo');
  await context.close();
});

test('F3-UI-03 «por jugar» en dorado y «en juego» en rojo, distinguibles', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  const ready = await css(page, cardSel('W1-2'), 'borderTopColor');
  assert.match(ready, /rgba\(255, 198, 51, 0\.5\)/, "borde dorado (ember 400) al 50 %");
  await page.click('[data-start="W1-1"]');
  await page.waitForFunction(() => document.querySelector('[aria-label^="Partido W1-1:"]').textContent.includes('en juego'));
  assert.equal(await css(page, cardSel('W1-1'), 'borderTopColor'), 'rgb(245, 85, 85)', 'en juego: rojo (blaze 400 por el hover)');
  await page.mouse.move(2, 2);
  assert.equal(await css(page, cardSel('W1-1'), 'borderTopColor'), 'rgb(239, 43, 43)');
  await context.close();
});

test('F3-UI-04 el marcador usa dorado de acción, rojo de DQ y título KOA', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  await openMatch(page, 'W1-1');
  assert.match(await css(page, '[role="dialog"] h2', 'fontFamily'), /Barlow Condensed/);
  const saveBg = await page.evaluate(() => getComputedStyle([...document.querySelectorAll('[role="dialog"] .btn-primary')].pop()).backgroundColor);
  assert.equal(saveBg, 'rgb(254, 186, 23)');
  const dq = await page.evaluate(() => getComputedStyle([...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.startsWith('DQ a'))).color);
  assert.match(dq, /rgb\(2(4\d|55), \d+, \d+\)|rgb\(245, 85, 85\)|rgb\(255, 138, 138\)/);
  await context.close();
});

test('F3-UI-05 el camino resaltado de un jugador se dibuja en dorado', { skip }, async () => {
  const { page, context } = await openTournament(app, make());
  const c = await page.$eval(cardSel('W1-1'), (el) => { const r = el.children[1].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.move(c.x, c.y);
  await page.waitForFunction(() => [...document.querySelectorAll('svg path, svg polyline')].some((p) => p.getAttribute('stroke') === '#feba17'));
  await context.close();
});

test('F3-UI-06 sin errores de consola con la nueva paleta', { skip }, async () => {
  const { page, context, errors } = await openTournament(app, make('double', 6));
  await openMatch(page, 'W1-2');
  assert.deepEqual(errors, []);
  await context.close();
});
