/* Fase 3 — paleta KOA: los tokens salen de koa-hub.com/esports (css/style.css) y los textos cumplen contraste AA. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import config from '../tailwind.config.js';

const c = config.theme.extend.colors;
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('F3-01 las superficies y la tinta son los tokens de KOA eSports', () => {
  assert.equal(c.slate[950], '#0a0a0d', '--void');
  assert.equal(c.slate[900], '#131318', '--panel');
  assert.equal(c.slate[800], '#1b1b22', '--panel-2');
  assert.equal(c.slate[100], '#f4f3ef', '--ink');
  assert.equal(c.slate[400], '#9a9aa6', '--ink-muted');
});

test('F3-02 acento dorado (--ember) y rojo (--blaze) de KOA', () => {
  assert.equal(c.cyan[500], '#feba17');
  assert.equal(c.amber[500], '#feba17');
  assert.equal(c.red[500], '#ef2b2b');
  assert.equal(c.violet[500], '#ff5a3c', 'naranja intermedio del degradado «flame»');
});

test('F3-03 el texto cumple contraste AA (4.5:1) sobre las superficies KOA', () => {
  const surfaces = [c.slate[950], c.slate[900], c.slate[800]];
  const texts = { 'tinta': c.slate[100], 'texto secundario': c.slate[400], 'texto tenue': c.slate[500], 'dorado': c.cyan[300], 'rojo': c.red[400], 'naranja': c.violet[300] };
  for (const [name, fg] of Object.entries(texts)) for (const bg of surfaces) assert.ok(ratio(fg, bg) >= 4.5, `${name} ${fg} sobre ${bg}: ${ratio(fg, bg).toFixed(2)}`);
});

test('F3-04 el botón principal (texto negro sobre dorado) cumple contraste', () => {
  assert.ok(ratio(c.slate[950], c.cyan[500]) >= 7);
  assert.ok(ratio(c.slate[950], c.cyan[400]) >= 7, 'también en hover');
});

test('F3-05 tipografías de KOA: Barlow Condensed para títulos e Inter para el cuerpo', () => {
  assert.equal(config.theme.extend.fontFamily.display[0], '"Barlow Condensed"');
  assert.match(config.theme.extend.fontFamily.sans[0], /Inter/);
});

test('F3-06 no quedan colores de la paleta anterior (cian, violeta, azul pizarra) fuera de Tailwind', () => {
  const files = ['src/index.css', 'src/components/BracketView.jsx', 'index.html', 'public/favicon.svg'];
  const old = /#(22d3ee|38bdf8|a78bfa|8b5cf6|0f172a|020617|020817|334155)\b|rgba\(56, 189, 248|rgba\(139, 92, 246/i;
  for (const f of files) assert.doesNotMatch(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), old, f);
});

test('F3-07 el theme-color del navegador es el fondo KOA', () => {
  assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /name="theme-color" content="#0a0a0d"/);
});

test('F3-08 la interfaz no usa emojis: los iconos son SVG planos', () => {
  // Se permiten flechas de texto (← ↑ → ↓ ↔) y puntos (●); todo lo demás con aspecto de emoji se rechaza.
  const rx = /[\u{1F000}-\u{1FFFF}\u2196-\u21FF\u2600-\u27BF\u2B00-\u2BFF\u25B6\uFE0F]/u;
  const sueltos = [];
  for (const f of readdirSync(new URL('../src/components/', import.meta.url))) {
    readFileSync(new URL(`../src/components/${f}`, import.meta.url), 'utf8').split('\n').forEach((l, i) => {
      if (rx.test(l.replace(/\/\*.*?\*\//g, ''))) sueltos.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(sueltos, []);
});
