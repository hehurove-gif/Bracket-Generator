/* Fase 2 — llamados (banderitas): 3 llamados sin presentarse = DQ. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTournament, setScore, setDQ, swapSlots, resetResults, resolve, startMatch,
  callPlayer, uncallPlayer, callsOf, CALLS_TO_DQ, isDQ,
} from '../src/lib/engine.js';
import { toCompact, fromCompact, encodeShare, decodeShare } from '../src/lib/storage.js';

const names = (n) => Array.from({ length: n }, (_, i) => `J${i + 1}`);
const make = (format, n, settings) => createTournament({ format, names: names(n), settings: { bestOfEarly: 1, bestOfLate: 1, ...settings } });
const get = (t, id) => t.matches.find((m) => m.id === id);
// single de 4: W1-1 = p1 vs p4, W1-2 = p2 vs p3
const callN = (t, id, p, n) => { for (let i = 0; i < n; i++) t = callPlayer(t, id, p); return t; };

test('F2-01 cada llamado suma una banderita al jugador llamado (y solo a él)', () => {
  let t = make('single', 4);
  t = callPlayer(t, 'W1-1', 'p1');
  assert.equal(callsOf(get(t, 'W1-1'), 'p1'), 1);
  assert.equal(callsOf(get(t, 'W1-1'), 'p4'), 0);
  t = callPlayer(t, 'W1-1', 'p1');
  assert.equal(callsOf(get(t, 'W1-1'), 'p1'), 2);
  assert.equal(isDQ(t, 'p1'), false, 'con 2 llamados todavía no hay DQ');
  assert.equal(get(t, 'W1-1').status, 'ready');
});

test('F2-02 el 3.er llamado descalifica: pierde por forfeit y el rival avanza', () => {
  const t = callN(make('single', 4), 'W1-1', 'p4', CALLS_TO_DQ);
  assert.ok(isDQ(t, 'p4'));
  const m = get(t, 'W1-1');
  assert.equal(m.status, 'done');
  assert.equal(m.forfeit, 'b');
  assert.equal(m.winner, 'p1');
  assert.equal(callsOf(m, 'p4'), CALLS_TO_DQ, 'las 3 banderitas quedan visibles en el partido perdido');
  assert.equal(get(t, 'W2-1').a, 'p1', 'p1 ya está en la final');
});

test('F2-03 CALLS_TO_DQ es 3', () => assert.equal(CALLS_TO_DQ, 3));

test('F2-04 no se puede llamar a quien no está en el partido, está descalificado o no existe', () => {
  const t = make('single', 4);
  assert.equal(callPlayer(t, 'W1-1', 'p2'), t, 'p2 juega en otro partido');
  assert.equal(callPlayer(t, 'W1-1', 'zz'), t);
  assert.equal(callPlayer(t, 'no-existe', 'p1'), t);
  assert.equal(callPlayer(t, 'W2-1', 'p1'), t, 'partido pendiente');
});

test('F2-05 no se llama en partidos terminados, con BYE ni ya en juego', () => {
  const t = make('single', 4);
  const done = setScore(t, 'W1-1', 1, 0);
  assert.equal(callPlayer(done, 'W1-1', 'p1'), done);
  const live = startMatch(t, 'W1-1');
  assert.equal(callPlayer(live, 'W1-1', 'p1'), live, 'si ya está en juego, se presentó');
  const byes = make('single', 3);
  const bye = byes.matches.find((m) => m.status === 'bye');
  assert.equal(callPlayer(byes, bye.id, bye.winner), byes);
});

test('F2-06 tras el DQ por llamados el partido ya no admite más llamados', () => {
  const t = callN(make('single', 4), 'W1-1', 'p4', 3);
  assert.equal(callPlayer(t, 'W1-1', 'p1'), t);
  assert.equal(callPlayer(t, 'W1-1', 'p4'), t);
});

test('F2-07 uncallPlayer quita una banderita (mínimo 0) y no aplica a un partido ya perdido', () => {
  let t = callN(make('single', 4), 'W1-1', 'p1', 2);
  t = uncallPlayer(t, 'W1-1', 'p1');
  assert.equal(callsOf(get(t, 'W1-1'), 'p1'), 1);
  t = uncallPlayer(t, 'W1-1', 'p1');
  assert.equal(callsOf(get(t, 'W1-1'), 'p1'), 0);
  assert.equal(get(t, 'W1-1').calls, null, 'sin llamados el campo queda vacío');
  assert.equal(uncallPlayer(t, 'W1-1', 'p1'), t);
  const dq = callN(make('single', 4), 'W1-1', 'p4', 3);
  assert.equal(uncallPlayer(dq, 'W1-1', 'p4'), dq);
});

test('F2-08 reincorporar a un descalificado por llamados reinicia sus banderitas y el partido', () => {
  const dq = callN(make('single', 4), 'W1-1', 'p4', 3);
  const back = setDQ(dq, 'p4', false);
  assert.equal(isDQ(back, 'p4'), false);
  const m = get(back, 'W1-1');
  assert.equal(m.status, 'ready');
  assert.equal(m.calls, null);
  assert.equal(callsOf(m, 'p4'), 0);
});

test('F2-09 si cambian los jugadores del partido (intercambio de lugares) los llamados se reinician', () => {
  let t = callPlayer(make('single', 4), 'W1-1', 'p1');
  t = swapSlots(t, 'W1-1:a', 'W1-2:a'); // W1-1 pasa a p2 vs p4
  assert.equal(get(t, 'W1-1').a, 'p2');
  assert.equal(get(t, 'W1-1').calls, null);
});

test('F2-10 si el partido se juega y termina por marcador, las banderitas desaparecen', () => {
  let t = callPlayer(make('single', 4), 'W1-1', 'p1');
  t = setScore(t, 'W1-1', 1, 0);
  assert.equal(get(t, 'W1-1').status, 'done');
  assert.equal(get(t, 'W1-1').calls, null);
});

test('F2-11 reiniciar el torneo borra los llamados', () => {
  const t = resetResults(callN(make('single', 4), 'W1-1', 'p1', 2));
  assert.equal(get(t, 'W1-1').calls, null);
});

test('F2-12 formato compacto: sin llamados no cambia; con llamados viaja y se restaura', () => {
  assert.equal('c' in toCompact(make('single', 4)), false);
  let t = callN(make('single', 8), 'W1-1', 'p1', 1);
  t = callN(t, 'W1-1', 'p8', 2);
  const c = toCompact(t);
  assert.deepEqual(c.c.sort(), [['W1-1', 'p1', 1], ['W1-1', 'p8', 2]]);
  const back = fromCompact(JSON.parse(JSON.stringify(c)));
  assert.equal(callsOf(get(back, 'W1-1'), 'p1'), 1);
  assert.equal(callsOf(get(back, 'W1-1'), 'p8'), 2);
  assert.equal(get(back, 'W1-1').status, 'ready');
});

test('F2-13 un DQ por llamados sobrevive a guardar/restaurar (forfeit + 3 banderitas)', () => {
  const t = callN(make('single', 4), 'W1-1', 'p4', 3);
  const back = fromCompact(JSON.parse(JSON.stringify(toCompact(t))));
  assert.ok(isDQ(back, 'p4'));
  assert.equal(get(back, 'W1-1').forfeit, 'b');
  assert.equal(callsOf(get(back, 'W1-1'), 'p4'), 3);
});

test('F2-14 datos inválidos en «c» se ignoran sin romper la carga', () => {
  const c = toCompact(make('single', 4));
  c.c = [['W1-1', 'p1', 'x'], ['W1-1', 'p3', 2], ['XX', 'p1', 1], 'basura', null, ['W1-1', 'p1', 0], ['W1-1', 'p1', 1.5], [7, 'p1', 1]];
  const back = fromCompact(c);
  assert.equal(back.matches.filter((m) => m.calls).length, 0);
});

test('F2-15 un contador mayor al máximo en un archivo se limita a 3', () => {
  const c = toCompact(make('single', 4));
  c.c = [['W1-1', 'p1', 99]];
  assert.equal(callsOf(get(fromCompact(c), 'W1-1'), 'p1'), CALLS_TO_DQ);
});

test('F2-16 los llamados sobreviven al ciclo completo de enlace compartido', async () => {
  const t = callN(make('single', 4), 'W1-2', 'p3', 2);
  const back = await decodeShare(await encodeShare(t));
  assert.equal(callsOf(get(back, 'W1-2'), 'p3'), 2);
});

test('F2-17 torneos guardados sin el campo calls siguen resolviendo', () => {
  const t = make('double', 5);
  t.matches.forEach((m) => { delete m.calls; });
  assert.doesNotThrow(() => resolve(JSON.parse(JSON.stringify(t))));
});

test('F2-18 round robin y suizo: el 3.er llamado descalifica y sus partidos pendientes se pierden', () => {
  for (const [f, id] of [['roundrobin', 'R1-1'], ['swiss', 'S1-1']]) {
    const t0 = make(f, 4);
    const m0 = get(t0, id);
    const t = callN(t0, id, m0.a, 3);
    assert.ok(isDQ(t, m0.a), f);
    assert.equal(get(t, id).forfeit, 'a', f);
  }
});

test('F2-19 no muta el torneo recibido', () => {
  const t = make('single', 4);
  const snap = JSON.stringify(t);
  callPlayer(t, 'W1-1', 'p1');
  uncallPlayer(t, 'W1-1', 'p1');
  assert.equal(JSON.stringify(t), snap);
});
