/* Fase 5 (interfaz): el CSS se comporta en celulares comunes (320–430 px de ancho, vertical, y horizontal):
   sin desbordes horizontales, controles que no provocan zoom en iOS, objetivos táctiles usables y ventanas que caben. */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromeAvailable, startApp, make, openTournament, openMatch, clickButton, openHome, PHONES, phone, horizontalOverflow } from './helpers.mjs';

const skip = chromeAvailable ? false : 'Chrome no disponible (define CHROME_PATH)';
let app;
before(async () => { if (!skip) app = await startApp(); });
after(async () => { await app?.close(); });

const MIN_TARGET = 24; // WCAG 2.2 AA (2.5.8): objetivo mínimo 24×24 px CSS
const MIN_PRIMARY = 40; // acciones principales: cómodas con el pulgar

const noOverflow = async (page, label) => {
  const o = await horizontalOverflow(page);
  assert.ok(o.scrollWidth <= o.innerWidth, `${label}: la página scrollea en horizontal (${o.scrollWidth} > ${o.innerWidth})`);
  assert.deepEqual(o.bad, [], `${label}: elementos fuera de pantalla`);
};

/* Controles visibles demasiado pequeños para el dedo. */
const smallTargets = (page, scope = 'body') =>
  page.evaluate((sc, min) => {
    const out = [];
    for (const el of document.querySelector(sc).querySelectorAll('button, a[href], select, textarea, input:not([type="hidden"]), [role="button"]')) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none') continue;
      if (el.matches('input[type="checkbox"],input[type="radio"]') && el.closest('label')) { const lr = el.closest('label').getBoundingClientRect(); if (lr.height >= min && lr.width >= min) continue; }
      if (r.width < min || r.height < min) out.push(`${el.tagName.toLowerCase()} «${(el.getAttribute('aria-label') || el.textContent || el.id || el.type || '').trim().slice(0, 22)}» ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    return out;
  }, scope, MIN_TARGET);

/* Texto de botones/etiquetas cortado por su caja. */
const clippedText = (page) =>
  page.evaluate(() => [...document.querySelectorAll('button, .btn, label, h1, h2, h3')].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible').map((e) => (e.textContent || '').trim().slice(0, 30)));

const smallFonts = (page, scope = 'body') =>
  page.evaluate((sc) => [...document.querySelector(sc).querySelectorAll('input:not([type="checkbox"]):not([type="range"]):not([type="radio"]):not([type="file"]), select, textarea')].filter((e) => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => `${e.tagName.toLowerCase()}#${e.id || e.getAttribute('aria-label')} ${getComputedStyle(e).fontSize}`), scope);

const dialogFit = (page) =>
  page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    const r = d.getBoundingClientRect();
    const reach = (sel) => { const el = d.querySelector(sel); if (!el) return null; el.scrollIntoView({ block: 'end' }); const b = el.getBoundingClientRect(); return b.bottom <= innerHeight + 1 && b.top >= -1; };
    const buttons = [...d.querySelectorAll('button')];
    const last = buttons[buttons.length - 1];
    last?.scrollIntoView({ block: 'end' });
    const lb = last?.getBoundingClientRect();
    const hiddenX = [d, ...d.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible' && e.clientWidth > 0).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} ${e.scrollWidth}>${e.clientWidth}`);
    const dr = d.getBoundingClientRect();
    const outside = [...d.querySelectorAll('button, input, select')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > dr.right + 1 || b.left < dr.left - 1); }).map((e) => (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20));
    return { hiddenX, outside, l: r.left, r: r.right, t: r.top, b: r.bottom, W: innerWidth, H: innerHeight, lastReachable: !lb || (lb.bottom <= innerHeight + 1 && lb.top >= -1), closeReachable: reach('[aria-label="Cerrar"]') };
  });

for (const p of PHONES) {
  const vp = phone(p);

  test(`F5-UI ${p.name}: inicio sin desborde y con el título completo`, { skip }, async () => {
    const { page, context, errors } = await openHome(app, vp);
    await noOverflow(page, 'inicio');
    assert.equal(await page.$eval('h1', (h) => h.scrollWidth <= h.clientWidth + 1), true, 'h1 completo');
    assert.deepEqual(await smallTargets(page), [], 'objetivos táctiles pequeños');
    assert.deepEqual(await clippedText(page), []);
    assert.deepEqual(errors, []);
    await context.close();
  });

  test(`F5-UI ${p.name}: «Nuevo torneo» sin desborde, campos de 16 px y objetivos táctiles`, { skip }, async () => {
    const { page, context } = await openHome(app, vp);
    await page.click('.btn-primary');
    await page.waitForSelector('#t-name');
    await noOverflow(page, 'nuevo torneo');
    assert.deepEqual(await smallFonts(page), [], 'campos < 16 px (iOS haría zoom al enfocar)');
    assert.deepEqual(await smallTargets(page), [], 'objetivos táctiles < 24 px');
    assert.deepEqual(await clippedText(page), []);
    const h = await page.$eval('.btn-primary', (b) => b.getBoundingClientRect().height);
    assert.ok(h >= MIN_PRIMARY, `botón principal de ${Math.round(h)} px`);
    await context.close();
  });

  for (const [fmt, n] of [['single', 8], ['double', 8], ['roundrobin', 6], ['swiss', 8]]) {
    test(`F5-UI ${p.name}: torneo ${fmt} sin desborde y barra de acciones usable`, { skip }, async () => {
      const { page, context, errors } = await openTournament(app, make(fmt, n), vp);
      await noOverflow(page, fmt);
      assert.deepEqual(await smallTargets(page), [], 'objetivos táctiles < 24 px');
      assert.deepEqual(await clippedText(page), []);
      assert.deepEqual(errors, []);
      if (fmt !== 'roundrobin' && fmt !== 'swiss') {
        const c = await page.$eval('.bracket-canvas', (el) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, h: r.height, W: innerWidth }; });
        assert.ok(c.l >= 0 && c.r <= c.W + 1, 'el lienzo cabe en el ancho');
        assert.ok(c.h >= 320, `lienzo de ${Math.round(c.h)} px de alto`);
      }
      await context.close();
    });
  }

  test(`F5-UI ${p.name}: marcador y jugadores caben en pantalla y sus botones se alcanzan`, { skip }, async () => {
    const { page, context } = await openTournament(app, make('single', 8), vp);
    await openMatch(page, 'W1-1');
    let f = await dialogFit(page);
    assert.ok(f.l >= 0 && f.r <= f.W + 1, 'marcador: cabe en ancho');
    assert.deepEqual(f.hiddenX, [], 'marcador: contenido recortado en horizontal');
    assert.deepEqual(f.outside, [], 'marcador: controles fuera de la ventana');
    assert.ok(f.lastReachable && f.closeReachable, 'marcador: botones alcanzables');
    assert.deepEqual(await smallTargets(page, '[role="dialog"]'), [], 'marcador: objetivos táctiles');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
    await clickButton(page, 'Jugadores / DQ', 'body');
    await page.waitForSelector('[role="dialog"]');
    f = await dialogFit(page);
    assert.ok(f.l >= 0 && f.r <= f.W + 1 && f.t >= 0 && f.b <= f.H + 1, 'jugadores: cabe en pantalla');
    assert.deepEqual(f.hiddenX, [], 'jugadores: contenido recortado en horizontal');
    assert.deepEqual(await smallTargets(page, '[role="dialog"]'), [], 'jugadores: objetivos táctiles');
    await context.close();
  });
}

for (const p of [PHONES[0], PHONES[2], PHONES[4]]) {
  test(`F5-UI horizontal ${p.name}: sin desborde y ventanas alcanzables con scroll`, { skip }, async () => {
    const vp = phone(p, true);
    const { page, context } = await openTournament(app, make('single', 8), vp);
    await noOverflow(page, 'horizontal');
    // En pantallas muy bajas el lienzo queda bajo la barra: se baja la página hasta la tarjeta, como haría el usuario.
    await page.$eval('[data-match="W1-1"], [aria-label^="Partido W1-1"]', (el) => el.scrollIntoView({ block: 'center' }));
    await openMatch(page, 'W1-1');
    const f = await dialogFit(page);
    assert.ok(f.lastReachable, 'marcador: el último botón se alcanza');
    assert.ok(f.closeReachable, 'marcador: se puede cerrar');
    assert.ok(f.l >= 0 && f.r <= f.W + 1, 'marcador: cabe en ancho');
    await context.close();
  });
}

const nameFontPx = (page) =>
  page.evaluate(() => {
    const span = document.querySelector('[aria-label^="Partido W1-1:"] span.truncate, [aria-label^="Partido W1-1:"] [data-player] span:nth-child(2)');
    const k = Number(/scale\(([\d.]+)\)/.exec(document.querySelector('.origin-top-left').style.transform)?.[1] ?? 1);
    return parseFloat(getComputedStyle(span).fontSize) * k;
  });

for (const p of [PHONES[0], PHONES[3]]) {
  test(`F5-UI ${p.name}: al abrir, los nombres miden al menos 9 px y «Ajustar» muestra todo el bracket`, { skip }, async () => {
    const { page, context } = await openTournament(app, make('single', 16), phone(p));
    assert.ok((await nameFontPx(page)) >= 9, 'nombres legibles al abrir');
    const k0 = (await page.$eval('.origin-top-left', (el) => el.style.transform.match(/scale\(([\d.]+)\)/)[1]));
    await clickButton(page, 'Ajustar', 'body');
    const k1 = await page.$eval('.origin-top-left', (el) => el.style.transform.match(/scale\(([\d.]+)\)/)[1]);
    assert.ok(Number(k1) < Number(k0), `«Ajustar» aleja para ver todo (${k1} < ${k0})`);
    const fits = await page.evaluate(() => {
      const c = document.querySelector('.bracket-canvas').getBoundingClientRect();
      const g = document.querySelector('.origin-top-left').getBoundingClientRect();
      return g.left >= c.left - 10 && g.right <= c.right + 10;
    });
    assert.equal(fits, true, 'todo el ancho del bracket cabe');
    await context.close();
  });
}

test('F5-UI escritorio: el ajuste inicial sigue mostrando todo el bracket (sin zoom mínimo)', { skip }, async () => {
  const { page, context } = await openTournament(app, make('single', 16), { width: 1280, height: 900 });
  const fits = await page.evaluate(() => {
    const c = document.querySelector('.bracket-canvas').getBoundingClientRect();
    const g = document.querySelector('.origin-top-left').getBoundingClientRect();
    return g.left >= c.left - 10 && g.right <= c.right + 10 && g.bottom <= c.bottom + 10;
  });
  assert.equal(fits, true);
  await context.close();
});
