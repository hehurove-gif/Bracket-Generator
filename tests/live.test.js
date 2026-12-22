/* Fase 1 — «Iniciar match»: estado «en juego» en el motor y en el guardado/enlaces. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTournament, resolve, setScore, setDQ, swapSlots, resetResults, clearMatch, startMatch, stopMatch, isLive,
} from '../src/lib/engine.js';
import { toCompact, fromCompact, encodeShare, decodeShare } from '../src/lib/storage.js';

const names = (n) => Array.from({ length: n }, (_, i) => `J${i + 1}`);
const make = (format, n, settings) => createTournament({ format, names: names(n), settings: { bestOfEarly: 1, bestOfLate: 1, ...settings } });
const get = (t, id) => t.matches.find((m) => m.id === id);

test('F1-01 startMatch marca un partido listo como en juego con sus jugadores y la hora', () => {
  const t = make('single', 4);
  const next = startMatch(t, 'W1-1', 1000);
  const m = get(next, 'W1-1');
  assert.ok(isLive(m));
  assert.deepEqual(m.live, { a: m.a, b: m.b, at: 1000 });
  assert.equal(isLive(get(t, 'W1-1')), false, 'no muta el torneo original');
});

test('F1-02 solo se puede iniciar un partido listo y que no esté ya en juego', () => {
  const t = make('single', 4);
  assert.equal(startMatch(t, 'W2-1'), t, 'pendiente (faltan jugadores)');
  assert.equal(startMatch(t, 'no-existe'), t, 'no existe');
  const live = startMatch(t, 'W1-1', 5);
  assert.equal(startMatch(live, 'W1-1', 9), live, 'ya iniciado: no cambia la hora');
  assert.equal(get(live, 'W1-1').live.at, 5);
  const done = setScore(t, 'W1-1', 1, 0);
  assert.equal(startMatch(done, 'W1-1'), done, 'terminado');
  const byes = make('single', 3);
  const byeMatch = byes.matches.find((m) => m.status === 'bye');
  assert.equal(startMatch(byes, byeMatch.id), byes, 'BYE');
});

test('F1-03 pueden estar varios partidos en juego a la vez', () => {
  let t = make('single', 8);
  t = startMatch(t, 'W1-1', 1);
  t = startMatch(t, 'W1-2', 2);
  t = startMatch(t, 'W1-3', 3);
  assert.equal(t.matches.filter(isLive).length, 3);
});

test('F1-04 stopMatch cancela el inicio y es inofensivo si no estaba en juego', () => {
  const t = make('single', 4);
  const live = startMatch(t, 'W1-1');
  const off = stopMatch(live, 'W1-1');
  assert.equal(isLive(get(off, 'W1-1')), false);
  assert.equal(get(off, 'W1-1').status, 'ready');
  assert.equal(stopMatch(t, 'W1-1'), t);
});

test('F1-05 el estado en juego termina solo al decidirse el partido', () => {
  const t = startMatch(make('single', 4), 'W1-1');
  const done = setScore(t, 'W1-1', 1, 0);
  assert.equal(get(done, 'W1-1').status, 'done');
  assert.equal(isLive(get(done, 'W1-1')), false);
  assert.equal(get(done, 'W1-1').live, null);
});

test('F1-06 un marcador parcial (Bo3 1-0) no saca al partido de «en juego»', () => {
  let t = createTournament({ format: 'single', names: names(4), settings: { bestOfEarly: 3, bestOfLate: 3 } });
  t = startMatch(t, 'W1-1');
  t = setScore(t, 'W1-1', 1, 0);
  const m = get(t, 'W1-1');
  assert.equal(m.status, 'ready');
  assert.ok(isLive(m));
});

test('F1-07 si cambian los jugadores del partido (intercambio de lugares) deja de estar en juego', () => {
  const t = startMatch(make('single', 4), 'W1-1');
  const swapped = swapSlots(t, 'W1-1:a', 'W1-2:a');
  assert.equal(isLive(get(swapped, 'W1-1')), false);
  assert.equal(get(swapped, 'W1-1').status, 'ready');
});

test('F1-08 si un jugador es descalificado el partido se decide por forfeit y deja de estar en juego', () => {
  const t = startMatch(make('single', 4), 'W1-1');
  const m = get(t, 'W1-1');
  const dq = setDQ(t, m.a, true, 'W1-1');
  assert.equal(get(dq, 'W1-1').status, 'done');
  assert.equal(isLive(get(dq, 'W1-1')), false);
});

test('F1-09 reiniciar el torneo y borrar el resultado limpian «en juego»', () => {
  const t = startMatch(make('single', 4), 'W1-1');
  assert.equal(get(resetResults(t), 'W1-1').live, null);
  const done = setScore(startMatch(make('single', 4), 'W1-2'), 'W1-2', 1, 0);
  const cleared = clearMatch(done, 'W1-2');
  assert.equal(isLive(get(cleared, 'W1-2')), false);
});

test('F1-10 torneos guardados antes de esta función (sin campo live) siguen resolviendo', () => {
  const t = make('double', 5);
  t.matches.forEach((m) => { delete m.live; });
  assert.doesNotThrow(() => resolve(JSON.parse(JSON.stringify(t))));
});

test('F1-11 «en juego» viaja en el formato compacto y se restaura', () => {
  let t = make('single', 8);
  t = startMatch(t, 'W1-2', 4242);
  t = setScore(t, 'W1-1', 1, 0);
  const c = toCompact(t);
  assert.deepEqual(c.l, [['W1-2', 4242]]);
  const back = fromCompact(JSON.parse(JSON.stringify(c)));
  assert.ok(isLive(get(back, 'W1-2')));
  assert.equal(get(back, 'W1-2').live.at, 4242);
  assert.equal(get(back, 'W1-1').status, 'done');
});

test('F1-12 sin partidos en juego el formato compacto no cambia (enlaces anteriores iguales)', () => {
  const c = toCompact(make('single', 4));
  assert.equal('l' in c, false);
});

test('F1-13 datos inválidos en «l» se ignoran sin romper la carga', () => {
  const c = toCompact(make('single', 4));
  c.l = [['W1-1', 'ayer'], ['XX-9', 5], 'basura', null, ['W2-1', 7]];
  const back = fromCompact(c);
  assert.equal(back.matches.filter(isLive).length, 0);
});

test('F1-14 «en juego» sobrevive al ciclo completo de enlace compartido', async () => {
  const t = startMatch(make('single', 4), 'W1-1', 777);
  const back = await decodeShare(await encodeShare(t));
  assert.ok(isLive(get(back, 'W1-1')));
  assert.equal(get(back, 'W1-1').live.at, 777);
});

test('F1-15 round robin y suizo también permiten iniciar partidos', () => {
  for (const f of ['roundrobin', 'swiss']) {
    const t = startMatch(make(f, 4), f === 'swiss' ? 'S1-1' : 'R1-1');
    assert.equal(t.matches.filter(isLive).length, 1, f);
  }
});
