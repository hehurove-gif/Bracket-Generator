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
export async function openTournament(app, t, { width = 1280, height = 900 } = {}) {
  const context = await app.browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width, height });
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
