/* Arnés de pruebas de interfaz: levanta `vite preview` sobre dist/ y controla Chrome headless con puppeteer-core.
   Uso: npm run test:ui  (compila primero). Variable opcional CHROME_PATH si Chrome no está en /usr/bin/google-chrome. */
import { existsSync } from 'node:fs';
import { preview } from 'vite';
import puppeteer from 'puppeteer-core';
import { createTournament } from '../../src/lib/engine.js';
import { encodeShare } from '../../src/lib/storage.js';

export const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
export const chromeAvailable = existsSync(CHROME);

export async function startApp() {
  const server = await preview({ preview: { port: 0, host: '127.0.0.1' }, logLevel: 'silent' });
  const url = server.resolvedUrls.local[0];
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  return {
    url,
    browser,
    async close() {
      await browser.close();
      await server.close();
    },
  };
}

export const make = (format = 'single', n = 8, settings = {}) =>
  createTournament({ format, names: Array.from({ length: n }, (_, i) => `Jugador ${i + 1}`), settings: { bestOfEarly: 1, bestOfLate: 1, ...settings } });

/* Abre un torneo ya armado mediante el enlace compartido (#t=...), en un contexto de navegador nuevo y aislado. */
export async function openTournament(app, t, { width = 1280, height = 900, ...viewport } = {}) {
  const context = await app.browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width, height, ...viewport });
  // Diálogos (confirm): se guardan sus mensajes y se aceptan, salvo que la prueba ponga ctl.accept = false.
  const dialogs = [];
  const ctl = { accept: true };
  page.on('dialog', (d) => {
    dialogs.push(d.message());
    return ctl.accept ? d.accept() : d.dismiss();
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${app.url}#t=${await encodeShare(t)}`);
  await page.waitForSelector('[aria-label^="Partido"]', { timeout: 10000 });
  return { page, context, errors, dialogs, ctl };
}

export const cardSel = (id) => `[aria-label^="Partido ${id}:"]`;

export async function center(page, selector, child = null) {
  return page.$eval(selector, (el, c) => {
    const target = c == null ? el : el.children[c];
    const r = target.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, child);
}

/* Transformación actual del lienzo del bracket: { x, y, k }. */
export async function viewOf(page) {
  return page.evaluate(() => {
    const el = document.querySelector('.origin-top-left');
    const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(el.style.transform);
    return { x: Number(m[1]), y: Number(m[2]), k: Number(m[3]) };
  });
}

export async function dragMouse(page, from, to, { steps = 12, release = true } = {}) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
  if (release) await page.mouse.up();
}

/* Nombres (en orden) de las dos filas de un partido. */
export async function namesIn(page, id) {
  return page.$eval(cardSel(id), (el) => [1, 3].map((i) => el.children[i].querySelector('span[title]')?.getAttribute('title') ?? null));
}

export const hasDragChip = (page) => page.evaluate(() => !!document.querySelector('[class*="z-[70]"]'));

/* Un punto del lienzo sin tarjetas (para arrastrar «el fondo»). */
export async function emptySpot(page) {
  return page.evaluate(() => {
    const box = document.querySelector('.cursor-grab, .cursor-grabbing').getBoundingClientRect();
    return { x: box.left + box.width - 30, y: box.top + box.height - 30 };
  });
}

/* Abre el marcador de un partido pulsando su tarjeta (sobre el nombre del primer jugador). */
export async function openMatch(page, id) {
  const c = await center(page, cardSel(id), 1);
  await page.mouse.click(c.x, c.y);
  await page.waitForSelector('[role="dialog"]');
}

/* Pulsa un botón por su texto o aria-label dentro de `scope` (por defecto el diálogo abierto). */
export async function clickButton(page, label, scope = '[role="dialog"]') {
  const h = await page.evaluateHandle((sc, l) => [...document.querySelector(sc).querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || b.textContent).trim().startsWith(l)), scope, label);
  if (!h.asElement()) throw new Error(`No hay botón «${label}» en ${scope}`);
  await h.asElement().click();
}

/* Datos de una tarjeta: banderitas por fila (0 si no hay), texto de las filas y el texto completo. */
export async function cardInfo(page, id) {
  return page.$eval(cardSel(id), (el) => ({
    calls: [1, 3].map((i) => Number(el.children[i].querySelector('[data-calls]')?.getAttribute('data-calls') ?? 0)),
    rows: [1, 3].map((i) => el.children[i].textContent),
    text: el.textContent,
  }));
}

/* Celulares comunes (ancho × alto en px CSS, vertical). `phone()` los convierte en opciones de viewport con tacto y escala real. */
export const PHONES = [
  { name: 'iPhone SE 1.ª gen / Galaxy S5 (320×568)', width: 320, height: 568, dpr: 2 },
  { name: 'Android compacto (360×640)', width: 360, height: 640, dpr: 3 },
  { name: 'iPhone SE 2/3, 8 (375×667)', width: 375, height: 667, dpr: 2 },
  { name: 'iPhone 12/13/14 (390×844)', width: 390, height: 844, dpr: 3 },
  { name: 'Pixel 7 / iPhone 15 (393×852)', width: 393, height: 852, dpr: 3 },
  { name: 'Galaxy S / Pixel XL (412×915)', width: 412, height: 915, dpr: 2.6 },
  { name: 'iPhone Pro Max (430×932)', width: 430, height: 932, dpr: 3 },
];
export const phone = ({ width, height, dpr }, landscape = false) => ({
  width: landscape ? height : width,
  height: landscape ? width : height,
  deviceScaleFactor: dpr,
  isMobile: true,
  hasTouch: true,
});

/* Página de inicio (sin torneo) en un contexto nuevo; `viewport` admite las opciones de `phone()`. */
export async function openHome(app, viewport = { width: 1280, height: 900 }) {
  const context = await app.browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport(viewport);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(app.url);
  await page.waitForSelector('h1');
  return { page, context, errors };
}

/* Texto seleccionado ahora mismo en la página ('' = no hay selección). */
export const selectedText = (page) => page.evaluate(() => String(window.getSelection()));

/* Elementos que sobresalen horizontalmente del viewport sin estar dentro de un contenedor con scroll/recorte propio. */
export const horizontalOverflow = (page) =>
  page.evaluate(() => {
    const W = window.innerWidth;
    const clipped = (el) => {
      for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
        const o = getComputedStyle(p).overflowX;
        if (o !== 'visible') return true;
      }
      return false;
    };
    const bad = [];
    for (const el of document.body.querySelectorAll('*')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed' && el.getBoundingClientRect().width === 0) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if ((r.right > W + 1 || r.left < -1) && !clipped(el)) bad.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 3).join('.')} «${(el.textContent || '').trim().slice(0, 24)}» [${Math.round(r.left)}..${Math.round(r.right)}]`);
    }
    return { scrollWidth: document.documentElement.scrollWidth, innerWidth: W, bad: bad.slice(0, 8) };
  });
