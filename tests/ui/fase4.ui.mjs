/* Fase 4 (interfaz): desplazarse por el bracket nunca produce «selecciones falsas»: ni texto seleccionado, ni nombres
   arrastrados, ni marcadores abiertos por error, ni un paneo que se quede pegado. Ratón y tacto. */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromeAvailable, startApp, make, openTournament, cardSel, center, viewOf, emptySpot, dragMouse, hasDragChip, selectedText } from './helpers.mjs';

const skip = chromeAvailable ? false : 'Chrome no disponible (define CHROME_PATH)';
let app;
before(async () => { if (!skip) app = await startApp(); });
after(async () => { await app?.close(); });

const MOBILE = { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const modalOpen = (page) => page.evaluate(() => !!document.querySelector('[role="dialog"]'));
const moved = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Todo lo que NO debe pasar tras un desplazamiento. */
async function assertClean(page, label) {
  assert.equal(await selectedText(page), '', `${label}: no debe haber texto seleccionado`);
  assert.equal(await hasDragChip(page), false, `${label}: no debe haber un nombre «en el aire»`);
  assert.equal(await modalOpen(page), false, `${label}: no debe abrirse ningún marcador`);
}

/* Toque con un dedo: de `a` a `b` en `steps` pasos, `hold` ms antes de moverse. */
async function swipe(page, a, b, { steps = 8, hold = 0, end = true } = {}) {
  const t = await page.touchscreen.touchStart(a.x, a.y);
  if (hold) await sleep(hold);
  for (let i = 1; i <= steps; i++) await t.move(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps);
  if (end) await t.end();
  return t;
}

test('F4-UI-01 ratón: arrastrar desde un nombre mueve el lienzo sin seleccionar ni «levantar» nada', { skip }, async () => {
  const { page, context } = await openTournament(app, make('single', 8));
  const v0 = await viewOf(page);
  const c = await center(page, cardSel('W1-1'), 1);
  await dragMouse(page, c, { x: c.x + 140, y: c.y + 60 });
  assert.ok(moved(await viewOf(page), v0) > 100, 'el lienzo se movió');
  await assertClean(page, 'arrastre desde un nombre');
  await context.close();
});

test('F4-UI-02 ratón: arrastrar desde el fondo y salirse del lienzo (sobre títulos y botones) no selecciona texto', { skip }, async () => {
  const { page, context } = await openTournament(app, make('single', 8));
  const s = await emptySpot(page);
  await page.mouse.move(s.x, s.y);
  await page.mouse.down();
  await page.mouse.move(s.x - 200, s.y - 200, { steps: 10 });
  await page.mouse.move(120, 30, { steps: 10 }); // sobre el encabezado de la página
  await page.mouse.move(600, 80, { steps: 6 });
  await page.mouse.up();
  await assertClean(page, 'arrastre hacia fuera del lienzo');
  await context.close();
});

test('F4-UI-03 doble y triple clic sobre el lienzo (fondo, tarjeta, etiqueta de ronda) no seleccionan texto', { skip }, async () => {
  const { page, context } = await openTournament(app, make('single', 8));
  const spots = [await emptySpot(page), await center(page, cardSel('W1-2'), 1), await page.evaluate(() => {
    const r = [...document.querySelectorAll('.origin-top-left *')].find((e) => /cuartos|ronda|semifinal/i.test(e.textContent) && e.children.length === 0).getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })];
  for (const p of spots) {
    await page.mouse.click(p.x, p.y, { count: 3 });
    assert.equal(await selectedText(page), '', 'sin selección tras triple clic');
    await page.evaluate(() => document.querySelector('[role="dialog"]')?.querySelector('[aria-label="Cerrar"]')?.click());
    await page.keyboard.press('Escape');
  }
  await context.close();
});

test('F4-UI-04 ningún texto dentro del lienzo es seleccionable (user-select: none)', { skip }, async () => {
  const { page, context } = await openTournament(app, make('double', 8));
  const bad = await page.evaluate(() => {
    const root = document.querySelector('.origin-top-left').parentElement;
    const out = [];
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (el.closest('svg')) continue;
      if (getComputedStyle(el).userSelect !== 'none') out.push(`${el.tagName}.${String(el.className).slice(0, 40)}`);
    }
    return out.slice(0, 6);
  });
  assert.deepEqual(bad, []);
  await context.close();
});

test('F4-UI-05 un arrastre largo NO abre el marcador al soltar; un clic con temblor mínimo sí', { skip }, async () => {
  const { page, context } = await openTournament(app, make('single', 8));
  const c = await center(page, cardSel('W1-1'), 1);
  await dragMouse(page, c, { x: c.x + 50, y: c.y + 10 });
  assert.equal(await modalOpen(page), false, 'tras arrastrar 50 px no se abre');
  const c2 = await center(page, cardSel('W1-1'), 1);
  await page.mouse.move(c2.x, c2.y); await page.mouse.down(); await page.mouse.move(c2.x + 2, c2.y + 1); await page.mouse.up();
  await page.waitForSelector('[role="dialog"]', { timeout: 2000 });
  await context.close();
});

test('F4-UI-06 soltar el botón fuera del lienzo no deja el paneo «pegado»', { skip }, async () => {
  const { page, context } = await openTournament(app, make('single', 8));
  const s = await emptySpot(page);
  await page.mouse.move(s.x, s.y); await page.mouse.down();
  await page.mouse.move(s.x - 60, s.y - 20, { steps: 5 });
  await page.mouse.move(s.x - 60, 5, { steps: 5 }); // sale por arriba
  await page.mouse.up();
  const v = await viewOf(page);
  await page.mouse.move(s.x - 100, s.y - 100, { steps: 6 }); // vuelve a entrar sin botón
  await page.mouse.move(s.x - 20, s.y - 40, { steps: 6 });
  assert.deepEqual(await viewOf(page), v, 'el lienzo no se mueve sin botón pulsado');
  await assertClean(page, 'tras soltar fuera');
  await context.close();
});

test('F4-UI-07 clic derecho sobre una tarjeta no panea, no selecciona ni abre nada', { skip }, async () => {
  const { page, context } = await openTournament(app, make('single', 8));
  const v0 = await viewOf(page);
  const c = await center(page, cardSel('W1-3'), 1);
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.mouse.click(c.x, c.y, { button: 'middle' });
  assert.deepEqual(await viewOf(page), v0);
  await assertClean(page, 'clic derecho/central');
  await context.close();
});

test('F4-UI-08 la rueda sobre el lienzo hace zoom y no desplaza la página', { skip }, async () => {
  const { page, context } = await openTournament(app, make('single', 8), { width: 1280, height: 500 });
  const k0 = (await viewOf(page)).k;
  const s = await emptySpot(page);
  await page.mouse.move(s.x, s.y);
  await page.mouse.wheel({ deltaY: -300 });
  await sleep(100);
  assert.ok((await viewOf(page)).k > k0, 'hizo zoom');
  assert.equal(await page.evaluate(() => window.scrollY), 0, 'la página no se movió');
  await context.close();
});

test('F4-UI-09 tacto: deslizar desde un nombre mueve el lienzo (sin selección, sin chip, sin scroll de página)', { skip }, async () => {
  const { page, context } = await openTournament(app, make('single', 8), MOBILE);
  const v0 = await viewOf(page);
  const c = await center(page, cardSel('W1-1'), 1);
  await swipe(page, c, { x: c.x + 90, y: c.y + 50 });
  assert.ok(moved(await viewOf(page), v0) > 60, 'el lienzo se movió con el dedo');
  assert.equal(await page.evaluate(() => window.scrollY), 0, 'la página no hizo scroll');
  await assertClean(page, 'deslizamiento táctil');
  await context.close();
});

test('F4-UI-10 tacto: pulsación larga sobre un nombre NO levanta el nombre ni selecciona texto (modo mover apagado)', { skip }, async () => {
  const { page, context } = await openTournament(app, make('single', 8), MOBILE);
  const c = await center(page, cardSel('W1-1'), 1);
  const t = await page.touchscreen.touchStart(c.x, c.y);
  await sleep(700);
  assert.equal(await hasDragChip(page), false, 'sin chip durante la pulsación larga');
  assert.equal(await selectedText(page), '', 'sin selección durante la pulsación larga');
  await t.end();
  await sleep(100);
  assert.equal(await selectedText(page), '', 'sin selección al soltar');
  await context.close();
});

test('F4-UI-11 tacto con «Mover jugadores»: deslizar rápido sigue paneando; solo la pulsación larga levanta el nombre', { skip }, async () => {
  const { page, context } = await openTournament(app, make('single', 8), MOBILE);
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Mover jugadores')).click());
  const v0 = await viewOf(page);
  const c = await center(page, cardSel('W1-1'), 1);
  await swipe(page, c, { x: c.x + 80, y: c.y + 40 });
  assert.ok(moved(await viewOf(page), v0) > 50, 'deslizar rápido mueve el lienzo');
  assert.equal(await hasDragChip(page), false);
  const c2 = await center(page, cardSel('W1-1'), 1);
  const t = await page.touchscreen.touchStart(c2.x, c2.y);
  await sleep(600);
  assert.equal(await hasDragChip(page), true, 'la pulsación larga levanta el nombre');
  await t.end();
  await sleep(100);
  assert.equal(await hasDragChip(page), false, 'al soltar sin destino se cancela');
  assert.equal(await modalOpen(page), false);
  await context.close();
});

test('F4-UI-12 tacto: un toque abre el marcador; un deslizamiento sobre la misma tarjeta no', { skip }, async () => {
  const { page, context } = await openTournament(app, make('single', 8), MOBILE);
  const c = await center(page, cardSel('W1-2'), 1);
  await swipe(page, c, { x: c.x + 70, y: c.y });
  await sleep(400); // Chrome no genera «click» en un toque a <300 ms de un deslizamiento
  assert.equal(await modalOpen(page), false, 'deslizar no abre');
  const c2 = await center(page, cardSel('W1-2'), 1);
  await page.touchscreen.tap(c2.x, c2.y);
  await page.waitForSelector('[role="dialog"]', { timeout: 2000 });
  await context.close();
});

test('F4-UI-13 tacto: pellizco hace zoom sin abrir marcadores ni seleccionar', { skip }, async () => {
  const { page, context } = await openTournament(app, make('single', 8), MOBILE);
  const k0 = (await viewOf(page)).k;
  // Dedos en el centro del lienzo visible, siempre dentro del viewport.
  const { cx, cy } = await page.$eval('.bracket-canvas', (el) => {
    const r = el.getBoundingClientRect();
    return { cx: r.left + r.width / 2, cy: Math.min(r.top + r.height / 2, innerHeight - 40) };
  });
  const a = await page.touchscreen.touchStart(cx - 20, cy);
  const b = await page.touchscreen.touchStart(cx + 20, cy);
  for (let i = 1; i <= 8; i++) { await a.move(cx - 20 - i * 10, cy); await b.move(cx + 20 + i * 10, cy); }
  await a.end(); await b.end();
  await sleep(150);
  assert.ok((await viewOf(page)).k > k0 * 1.2, 'el pellizco hizo zoom');
  await assertClean(page, 'pellizco');
  await context.close();
});

test('F4-UI-14 doble toque rápido sobre el lienzo no hace zoom de página ni selecciona', { skip }, async () => {
  const { page, context } = await openTournament(app, make('single', 8), MOBILE);
  const s = await emptySpot(page);
  await page.touchscreen.tap(s.x, s.y); await page.touchscreen.tap(s.x, s.y);
  await sleep(200);
  assert.equal(await page.evaluate(() => window.visualViewport.scale), 1, 'sin zoom de página');
  assert.equal(await selectedText(page), '');
  await context.close();
});
