import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CARD_W, computeLayout } from '../lib/layout.js';
import { playerAt, slotOf } from '../lib/engine.js';
import MatchCard from './MatchCard.jsx';
import Icon from './Icon.jsx';

const MIN_K = 0.15;
const MAX_K = 2.2;
// En pantallas angostas el ajuste automático no baja de este zoom (nombres legibles); «Ajustar» sí muestra todo el bracket.
const READABLE_K = 0.7;
const NARROW = 640;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* Lienzo del bracket: se arrastra para moverlo, rueda / pellizco / botones para el zoom,
   y se puede pasar a pantalla completa (útil para proyectarlo o para stream). */
/* `onSwap` habilita el arrastre de nombres, pero solo cuando se activa «Mover jugadores» (apagado por defecto):
   así el lienzo siempre se puede mover desde cualquier punto, incluso encima de una tarjeta, y un arrastre
   accidental nunca deja la interfaz «agarrada». Con el modo activo, agarra a un jugador en cualquier ronda donde
   aparezca y suéltalo sobre otro jugador (también en cualquier ronda) o sobre un lugar de BYE: se intercambian sus
   lugares de entrada al bracket. Con ratón empieza al mover; en pantallas táctiles hay que mantener pulsado un
   momento. Esc, clic derecho, soltar fuera de un destino o perder el foco de la ventana cancelan el arrastre. */
export default function BracketView({ t, names, seeds, colors, hl, setHl, onOpen, onStart, onSwap, allowBye, readOnly, height = '70vh' }) {
  const layout = useMemo(() => computeLayout(t), [t]);
  const byId = useMemo(() => new Map(t.matches.map((m) => [m.id, m])), [t]);
  const dqSet = useMemo(() => new Set(t.dq || []), [t]);
  const wrapRef = useRef(null);
  const viewRef = useRef(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [full, setFull] = useState(false);
  const ptrs = useRef(new Map());
  const travel = useRef(0);
  const pinch = useRef(0);
  const fitted = useRef('');
  const [moveMode, setMoveMode] = useState(false);
  const canDrag = !!onSwap && moveMode;
  const [drag, setDrag] = useState(null); // { id, x, y, over }
  const dragRef = useRef(null);
  const pending = useRef(null);
  const latest = useRef({});
  latest.current = { t, onSwap, setHl };

  const fitTo = useCallback((readable) => {
    const el = viewRef.current;
    if (!el) return;
    const { clientWidth: vw, clientHeight: vh } = el;
    let k = clamp(Math.min(vw / layout.width, vh / layout.height, 1), MIN_K, 1);
    if (readable && vw < NARROW) k = Math.max(k, READABLE_K);
    setView({ k, x: Math.max(8, (vw - layout.width * k) / 2), y: 8 });
  }, [layout.width, layout.height]);
  const fit = useCallback(() => fitTo(false), [fitTo]);

  // Ajuste automático solo cuando cambia la estructura (no en cada marcador).
  const structureKey = `${t.format}|${t.players.length}|${layout.width}x${layout.height}`;
  useLayoutEffect(() => {
    if (fitted.current !== structureKey) {
      fitted.current = structureKey;
      fitTo(true);
    }
  }, [structureKey, fitTo]);

  useEffect(() => {
    const el = viewRef.current;
    const onWheel = (e) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      setView((v) => {
        const k = clamp(v.k * Math.exp(-e.deltaY * 0.0015), MIN_K, MAX_K);
        const f = k / v.k;
        return { k, x: px - (px - v.x) * f, y: py - (py - v.y) * f };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    const onFs = () => setFull(document.fullscreenElement === wrapRef.current);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    if (full) fit();
  }, [full, fit]);

  useEffect(() => {
    if (!onSwap) setMoveMode(false); // p. ej. al entrar en simulación
  }, [onSwap]);

  const zoomBy = (f) =>
    setView((v) => {
      const el = viewRef.current;
      const cx = el.clientWidth / 2;
      const cy = el.clientHeight / 2;
      const k = clamp(v.k * f, MIN_K, MAX_K);
      const g = k / v.k;
      return { k, x: cx - (cx - v.x) * g, y: cy - (cy - v.y) * g };
    });

  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await wrapRef.current.requestFullscreen();
    } catch {
      /* algunos navegadores móviles no lo permiten */
    }
  };

  const cancelPending = () => {
    clearTimeout(pending.current?.timer);
    pending.current = null;
  };
  const beginDrag = (id, x, y) => {
    cancelPending();
    travel.current = 99; // evita que el clic final abra el marcador
    dragRef.current = { id };
    latest.current.setHl?.(id);
    navigator.vibrate?.(8);
    setDrag({ id, x, y, over: null });
  };

  const onPointerDown = (e) => {
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    travel.current = 0;
    if (canDrag && ptrs.current.size === 1 && (e.pointerType !== 'mouse' || e.button === 0)) {
      const row = e.target.closest?.('[data-player]');
      if (row) {
        const id = row.dataset.player;
        const mouse = e.pointerType === 'mouse';
        cancelPending();
        pending.current = { id, mouse, timer: mouse ? null : setTimeout(() => beginDrag(id, e.clientX, e.clientY), 350) };
      }
    }
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      pinch.current = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };
  const onPointerMove = (e) => {
    const prev = ptrs.current.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    ptrs.current.set(e.pointerId, cur);
    if (dragRef.current) return; // arrastrando un nombre: el lienzo no se mueve
    if (ptrs.current.size === 1) {
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      travel.current += Math.abs(dx) + Math.abs(dy);
      const p = pending.current;
      if (p?.mouse) {
        if (travel.current > 5) beginDrag(p.id, cur.x, cur.y);
        return;
      }
      if (p && travel.current > 10) cancelPending(); // el dedo se movió antes de la pulsación larga: es un paneo
      if (travel.current > 6) setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    } else if (ptrs.current.size === 2) {
      travel.current = 99;
      const [a, b] = [...ptrs.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current) {
        const r = viewRef.current.getBoundingClientRect();
        const cx = (a.x + b.x) / 2 - r.left;
        const cy = (a.y + b.y) / 2 - r.top;
        const f = d / pinch.current;
        setView((v) => {
          const k = clamp(v.k * f, MIN_K, MAX_K);
          const g = k / v.k;
          return { k, x: cx - (cx - v.x) * g, y: cy - (cy - v.y) * g };
        });
      }
      pinch.current = d;
    }
  };
  const onPointerUp = (e) => {
    ptrs.current.delete(e.pointerId);
    pinch.current = 0;
    cancelPending();
  };

  // Mientras se arrastra un nombre se escucha en toda la ventana (el cursor puede salir del lienzo).
  const dragId = drag?.id;
  useEffect(() => {
    if (!dragId) return undefined;
    // Destino: 'p:<jugador>' (cualquier aparición de un jugador) o 's:<casilla>' (un lugar de BYE).
    const targetAt = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-player],[data-slot]');
      if (!el) return null;
      if (el.dataset.player) return `p:${el.dataset.player}`;
      return el.dataset.slot ? `s:${el.dataset.slot}` : null;
    };
    const move = (e) => {
      e.preventDefault();
      setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY, over: targetAt(e) } : d));
    };
    const end = (e, commit) => {
      const d = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      ptrs.current.clear();
      latest.current.setHl?.(null);
      if (!commit || !d) return;
      const target = targetAt(e);
      if (!target) return;
      const { t: cur, onSwap: swap } = latest.current;
      const from = slotOf(cur, d.id);
      const toPlayer = target.startsWith('p:') ? target.slice(2) : playerAt(cur, target.slice(2));
      const to = target.startsWith('p:') ? slotOf(cur, toPlayer) : target.slice(2);
      if (to && from && to !== from) swap?.({ from, to, fromPlayer: d.id, toPlayer });
    };
    const up = (e) => end(e, true);
    const cancel = (e) => end(e, false);
    const key = (e) => e.key === 'Escape' && end({ clientX: -1, clientY: -1 }, false);
    const abort = () => end({ clientX: -1, clientY: -1 }, false); // clic derecho o ventana sin foco: nunca queda «agarrado»
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key);
    window.addEventListener('contextmenu', abort);
    window.addEventListener('blur', abort);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key);
      window.removeEventListener('contextmenu', abort);
      window.removeEventListener('blur', abort);
    };
  }, [dragId]);

  // Mientras se arrastra, pasar el cursor por otros nombres no cambia el resaltado.
  const hoverHl = useCallback((v) => {
    if (!dragRef.current) latest.current.setHl?.(v);
  }, []);

  // ¿Esta casilla es el destino que se está señalando? (no se resalta el propio jugador que se arrastra)
  const over = drag && drag.over !== `p:${drag.id}` ? drag.over : null;
  const isDrop = (m, side) => {
    if (!over) return false;
    if (over.startsWith('p:')) return (side === 'a' ? m.a : m.b) === over.slice(2);
    return over === `s:${m.id}:${side}`;
  };

  // Referencia estable para que las tarjetas memorizadas no se repinten en cada render.
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const open = useCallback((m) => {
    if (travel.current > 6) return; // fue un arrastre, no un clic
    onOpenRef.current?.(m);
  }, []);
  const onStartRef = useRef(onStart);
  onStartRef.current = onStart;
  const start = useCallback((m) => {
    if (travel.current > 6) return;
    onStartRef.current?.(m);
  }, []);

  const toggleMove = () => {
    cancelPending();
    setMoveMode((v) => !v);
  };

  return (
    <div ref={wrapRef} className={`relative flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/60 ${full ? 'bg-slate-950' : ''}`}>
      <div className="order-first flex items-center justify-end gap-1 border-b border-slate-800 bg-slate-900/60 p-1">
        {onSwap && (
          <button
            type="button"
            className={`btn mr-auto ${moveMode ? '!border-amber-300 !bg-amber-400 !text-slate-950 hover:!bg-amber-300' : 'btn-ghost'}`}
            aria-pressed={moveMode}
            onClick={toggleMove}
            title="Activa este modo para arrastrar un nombre sobre otro y cambiarlos de lugar. Apagado, el lienzo se mueve desde cualquier punto."
          >
            <Icon name="move" /> Mover jugadores{moveMode ? ': activado' : ''}
          </button>
        )}
        <button type="button" className="btn btn-ghost !px-2.5" onClick={() => zoomBy(1 / 1.25)} aria-label="Alejar">−</button>
        <span className="w-11 text-center font-mono text-xs text-slate-400">{Math.round(view.k * 100)}%</span>
        <button type="button" className="btn btn-ghost !px-2.5" onClick={() => zoomBy(1.25)} aria-label="Acercar">+</button>
        <button type="button" className="btn btn-ghost" onClick={fit}>Ajustar</button>
        <button type="button" className="btn btn-ghost" onClick={toggleFull} aria-label={full ? 'Salir de pantalla completa' : 'Pantalla completa'}>
          <Icon name="full" />
          <span className="hidden sm:inline">{full ? 'Salir' : 'Pantalla completa'}</span>
        </button>
      </div>
      <div
        ref={viewRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={onPointerUp}
        className={`bracket-canvas relative touch-none select-none overflow-hidden ${drag ? 'cursor-grabbing' : 'cursor-grab active:cursor-grabbing'}`}
        style={{ height: full ? 'calc(100vh - 44px)' : height, minHeight: 320 }}
      >
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{ width: layout.width, height: layout.height, transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}
        >
          <svg className="pointer-events-none absolute left-0 top-0" width={layout.width} height={layout.height} aria-hidden="true">
            {layout.lines.map((l) => {
              const mid = l.mid ?? l.x1 + (l.x2 - l.x1) / 2;
              const hot = hl && [l.from, l.to].some((id) => {
                const m = byId.get(id);
                return m && (m.a === hl || m.b === hl);
              });
              return (
                <path
                  key={l.id}
                  d={`M${l.x1} ${l.y1} H${mid} V${l.y2} H${l.x2}`}
                  fill="none"
                  stroke={hot ? '#feba17' : '#34343e'}
                  strokeWidth={hot ? 2 : 1.5}
                  strokeDasharray={l.dashed ? '5 4' : undefined}
                />
              );
            })}
          </svg>

          {layout.titles.map((s) => (
            <div key={s.key} className="absolute font-display text-sm font-semibold uppercase tracking-widest text-violet-300" style={{ left: 24, top: s.y }}>
              {s.title}
            </div>
          ))}
          {layout.headers.map((h) => (
            <div key={h.key} className="absolute text-xs font-medium text-slate-400" style={{ left: h.x, top: h.y, width: CARD_W }}>
              {h.label}
            </div>
          ))}
          {layout.nodes.map(({ m, x, y }) => (
            <MatchCard
              key={m.id}
              m={m}
              names={names}
              seeds={seeds}
              colors={colors}
              hlA={!!hl && m.a === hl}
              hlB={!!hl && m.b === hl}
              setHl={hoverHl}
              onOpen={open}
              onStart={onStart && !readOnly ? start : undefined}
              readOnly={readOnly}
              canDrag={canDrag}
              allowBye={allowBye}
              dropA={isDrop(m, 'a')}
              dropB={isDrop(m, 'b')}
              dqA={dqSet.has(m.a)}
              dqB={dqSet.has(m.b)}
              x={x}
              y={y}
            />
          ))}
        </div>
      </div>

      {drag && (
        <div
          className="pointer-events-none fixed z-[70] rounded-lg border bg-slate-900 px-3 py-1.5 text-sm font-bold shadow-2xl"
          style={{ left: drag.x + 14, top: drag.y + 14, color: colors.get(drag.id), borderColor: colors.get(drag.id) }}
        >
          {names.get(drag.id)}
          <span className="ml-2 text-[11px] font-normal text-slate-400">{over ? 'suelta para intercambiar' : 'suéltalo sobre otro jugador'}</span>
        </div>
      )}

      {!full && (
        <p className="border-t border-slate-800 px-3 py-1.5 text-[11px] text-slate-500">
          Arrastra el fondo para mover · rueda o pellizco para el zoom · pasa el cursor sobre un jugador para seguir su camino
          {onSwap && !moveMode && ' · «Mover jugadores» para cambiar a alguien de lugar'}
          {canDrag && ' · Modo mover jugadores: arrastra un nombre sobre otro (Esc cancela) · apágalo para mover el lienzo desde cualquier punto'}
        </p>
      )}
    </div>
  );
}
