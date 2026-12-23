import { useEffect, useRef, useState } from 'react';
import { CALLS_TO_DQ, callsOf, isLive } from '../lib/engine.js';
import Flag from './Flag.jsx';
import Icon from './Icon.jsx';

/* Tiempo transcurrido desde `at` (ms) como m:ss; se refresca cada segundo mientras haya un inicio. */
function useElapsed(at) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!at) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [at]);
  if (!at) return '';
  const sec = Math.max(0, Math.floor((now - at) / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

function Stepper({ label, seed, color, value, onChange, max, win }) {
  return (
    <div className={`flex min-w-0 flex-1 flex-col items-center gap-2 rounded-xl border p-3 ${win ? 'border-cyan-400/60 bg-cyan-400/5' : 'border-slate-800'}`}>
      <p className="max-w-full truncate text-center text-sm font-bold" style={{ color }} title={label}>
        <span className="mr-1 font-mono text-[10px] text-slate-500">{seed}</span>
        {label}
      </p>
      <div className="flex items-center gap-2">
        <button type="button" className="btn !px-3" onClick={() => onChange(Math.max(0, value - 1))} aria-label={`Restar a ${label}`}>−</button>
        <span className="w-12 text-center font-mono text-3xl">{value}</span>
        <button type="button" className="btn !px-3" onClick={() => onChange(Math.min(max, value + 1))} aria-label={`Sumar a ${label}`}>+</button>
      </div>
    </div>
  );
}

/* Marcador de un partido, con DQ. `onDQ(jugador, on, partido)` devuelve true si se aplicó (puede pedir confirmación). */
export default function ScoreModal({ m, t, names, seeds, colors, onSave, onClear, onDQ, onStart, onStop, onCall, onUncall, onClose }) {
  const bestOf = m.bo;
  const need = Math.ceil(bestOf / 2);
  const draws = t.settings.allowDraw && (t.format === 'roundrobin' || t.format === 'swiss');
  const [a, setA] = useState(m.scoreA ?? 0);
  const [b, setB] = useState(m.scoreB ?? 0);
  const ref = useRef(null);
  const live = isLive(m);
  const elapsed = useElapsed(live ? m.live.at : null);
  const max = bestOf === 1 ? 1 : need;
  const cap = draws ? 99 : max;

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const hint =
    a === b && a > 0 && !draws
      ? 'Los empates no son válidos aquí: alguien tiene que ganar.'
      : a !== b && Math.max(a, b) < need
        ? `Al mejor de ${bestOf}: gana quien llegue a ${need}.`
        : null;

  const setWinner = (side) => {
    const loser = side === 'a' ? b : a;
    const l = Math.min(loser, need - 1);
    if (side === 'a') { setA(need); setB(l); } else { setB(need); setA(l); }
  };

  const forfeiter = m.forfeit ? (m.forfeit === 'a' ? m.a : m.b) : null;
  const dq = (id, on) => {
    if (onDQ?.(id, on, m.id)) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Marcador ${m.id}`} className="card max-h-[calc(100dvh-1.5rem)] w-full max-w-md space-y-4 overflow-y-auto overscroll-contain outline-none">
        <div className="flex items-center justify-between">
          <h2 className="text-lg uppercase tracking-wide text-cyan-300">
            Partido {m.id}
            {bestOf > 1 && <span className="ml-2 text-slate-500">Bo{bestOf}</span>}
          </h2>
          <button type="button" className="btn btn-ghost !px-2" onClick={onClose} aria-label="Cerrar"><Icon name="close" /></button>
        </div>

        {forfeiter ? (
          <>
            <div className="rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm">
              <p>
                <strong style={{ color: colors.get(forfeiter) }}>{names.get(forfeiter)}</strong>{' '}
                está descalificado (DQ).{' '}
                <strong style={{ color: colors.get(m.winner) }}>{names.get(m.winner)}</strong> avanza por forfeit.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Si fue un error, reincorpóralo: se quita su DQ en todo el torneo y se reinician los partidos que dependían de este.
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn" onClick={onClose}>Cerrar</button>
              <button type="button" className="btn btn-primary ml-auto" onClick={() => dq(forfeiter, false)}>Reincorporar a {names.get(forfeiter)}</button>
            </div>
          </>
        ) : (
          <>
            {m.status === 'ready' && !live && onCall && (
              <div className="space-y-2 rounded-xl border border-slate-800 p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Llamados a estación</p>
                {[m.a, m.b].map((id) => {
                  const n = callsOf(m, id);
                  return (
                    <div key={id} className="flex flex-wrap items-center gap-x-2 gap-y-1" data-call-row={id}>
                      <span className="min-w-[7rem] flex-1 truncate text-sm font-semibold" style={{ color: colors.get(id) }} title={names.get(id)}>{names.get(id)}</span>
                      <span role="img" aria-label={`${n} de ${CALLS_TO_DQ} llamados`} className={`flex items-center gap-0.5 ${n >= CALLS_TO_DQ - 1 ? 'text-red-400' : 'text-amber-300'}`}>
                        {Array.from({ length: CALLS_TO_DQ }, (_, i) => (
                          <span key={i} className={i < n ? '' : 'text-slate-600'}><Flag on={i < n} className="h-4 w-3.5" /></span>
                        ))}
                      </span>
                      <button type="button" className="btn !px-2 !py-1 text-xs" onClick={() => onUncall?.(id)} disabled={!n} aria-label={`Quitar un llamado a ${names.get(id)}`}>−</button>
                      <button type="button" className="btn !border-amber-400/50 !py-1 text-xs !text-amber-200 hover:!bg-amber-400/10" onClick={() => onCall(id)} aria-label={`Llamar a ${names.get(id)}`}>
                        <Flag className="h-3.5 w-3" /> Llamar
                      </button>
                    </div>
                  );
                })}
                <p className="text-[11px] text-slate-500">Con {CALLS_TO_DQ} llamados sin presentarse, el jugador queda descalificado (DQ).</p>
              </div>
            )}
            {m.status === 'ready' && (onStart || onStop) && (
              <div className={`flex items-center gap-2 rounded-xl border p-3 ${live ? 'border-red-500/60 bg-red-500/10' : 'border-slate-800'}`}>
                {live ? (
                  <>
                    <p role="status" className="min-w-0 flex-1 text-sm font-bold text-red-400">
                      <span aria-hidden="true" className="motion-safe:animate-pulse">●</span> Match en juego
                      <span className="ml-2 font-mono font-normal text-red-300">{elapsed}</span>
                    </p>
                    <button type="button" className="btn !py-1 text-xs" onClick={onStop}>Cancelar inicio</button>
                  </>
                ) : (
                  <>
                    <p className="min-w-0 flex-1 text-xs text-slate-400">Cuando los dos jugadores estén listos en su estación.</p>
                    <button type="button" className="btn btn-primary" onClick={onStart}><Icon name="play" /> Iniciar match</button>
                  </>
                )}
              </div>
            )}
            <div className="flex flex-col gap-3 min-[400px]:flex-row">
              <Stepper label={names.get(m.a)} seed={seeds.get(m.a)} color={colors.get(m.a)} value={a} onChange={setA} max={cap} win={a > b} />
              <Stepper label={names.get(m.b)} seed={seeds.get(m.b)} color={colors.get(m.b)} value={b} onChange={setB} max={cap} win={b > a} />
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn flex-1" onClick={() => setWinner('a')}>Gana {names.get(m.a)}</button>
              <button type="button" className="btn flex-1" onClick={() => setWinner('b')}>Gana {names.get(m.b)}</button>
            </div>
            {hint && <p className="text-xs text-amber-300">{hint}</p>}
            {m.status === 'done' && (
              <p className="text-xs text-slate-400">
                Si cambias el ganador, los partidos siguientes que dependían de este se reinician solos.
              </p>
            )}
            <div className="flex gap-2">
              {(m.scoreA != null || m.scoreB != null) && (
                <button type="button" className="btn" onClick={() => { onClear(); onClose(); }}>Borrar resultado</button>
              )}
              <button type="button" className="btn btn-primary ml-auto" onClick={() => { onSave(a, b); onClose(); }}>
                Guardar
              </button>
            </div>
            {onDQ && (
              <div className="border-t border-slate-800 pt-3">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">Descalificar (DQ)</p>
                <div className="flex gap-2">
                  <button type="button" className="btn flex-1 !border-red-400/40 !text-red-300 hover:!bg-red-500/10" onClick={() => dq(m.a, true)}>
                    DQ a {names.get(m.a)}
                  </button>
                  <button type="button" className="btn flex-1 !border-red-400/40 !text-red-300 hover:!bg-red-500/10" onClick={() => dq(m.b, true)}>
                    DQ a {names.get(m.b)}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
