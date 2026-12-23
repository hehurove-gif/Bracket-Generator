import { memo } from 'react';
import { BYE, CALLS_TO_DQ, callsOf, isLive } from '../lib/engine.js';
import { Flags } from './Flag.jsx';
import { CARD_H, CARD_W } from '../lib/layout.js';
import Icon from './Icon.jsx';

function slotLabel(src, m) {
  if (m.reset) return 'Si gana losers';
  if (!src) return 'Por definir';
  if (src.t === 'w') return `Ganador ${src.m}`;
  if (src.t === 'l') return `Perdedor ${src.m}`;
  return 'Por definir';
}

function Row({ id, score, isWinner, isLoser, names, seeds, colors, active, setHl, pending, draw, slot, grab, drop, ff, dq, calls = 0 }) {
  const bye = id === BYE;
  const real = id && !bye;
  const name = real ? names.get(id) : null;
  const color = real ? colors.get(id) : undefined;
  return (
    <div
      onMouseEnter={() => real && setHl?.(id)}
      onMouseLeave={() => setHl?.(null)}
      data-slot={slot || undefined}
      data-player={grab && real ? id : undefined}
      className={`flex h-[32px] items-center gap-2 border-l-[3px] pl-2 pr-2.5 text-sm transition-colors ${
        drop ? 'bg-cyan-400/25 ring-2 ring-inset ring-cyan-300' : active ? 'bg-white/10' : ''
      } ${grab && real ? 'cursor-grab' : ''}`}
      style={{ borderLeftColor: color ?? 'transparent' }}
    >
      <span className="w-5 shrink-0 text-right font-mono text-[10px] text-slate-500">{real ? seeds.get(id) : ''}</span>
      <span
        className={`min-w-0 flex-1 truncate ${isWinner ? 'font-bold' : 'font-medium'} ${isLoser || dq ? 'opacity-50' : ''} ${dq ? 'line-through' : ''} ${!name ? 'text-xs font-normal italic text-slate-500' : ''}`}
        style={name ? { color } : undefined}
        title={name || undefined}
      >
        {name ?? (bye ? 'BYE' : pending)}
      </span>
      {calls > 0 && (
        <span role="img" aria-label={`${calls} ${calls === 1 ? 'llamado' : 'llamados'} de ${CALLS_TO_DQ}`} title={`Llamado${calls === 1 ? '' : 's'}: ${calls} de ${CALLS_TO_DQ} (con ${CALLS_TO_DQ} queda descalificado)`} data-calls={calls} className="flex shrink-0">
          <Flags n={calls} max={CALLS_TO_DQ} />
        </span>
      )}
      <span
        className={`w-7 shrink-0 rounded text-center font-mono ${ff === 'dq' ? 'bg-red-500/80 text-[10px] font-bold text-white' : ff === 'win' ? 'text-xs font-bold text-slate-950' : `text-sm ${isWinner ? 'font-bold text-slate-950' : draw ? 'bg-slate-600/60 text-slate-100' : 'bg-slate-800 text-slate-300'}`} ${score == null && !ff ? 'opacity-0' : ''}`}
        style={isWinner || ff === 'win' ? { backgroundColor: color } : undefined}
        title={ff === 'dq' ? 'Descalificado (DQ)' : ff === 'win' ? 'Avanza por forfeit' : undefined}
      >
        {ff === 'dq' ? 'DQ' : ff === 'win' ? 'W' : (score ?? 0)}
      </span>
    </div>
  );
}

/* Tarjeta de un partido. En el bracket va en posición absoluta (x, y); en listas ocupa todo el ancho.
   Está memorizada: pasar el cursor sobre un jugador solo vuelve a pintar las tarjetas donde aparece. */
function MatchCard({ m, names, seeds, colors, hlA, hlB, setHl, onOpen, onStart, readOnly, canDrag, allowBye, dropA, dropB, dqA, dqB, x, y }) {
  const fixed = x != null;
  const clickable = !readOnly && (m.status === 'ready' || m.status === 'done');
  const dim = m.status === 'bye' || m.status === 'skipped';
  const winnerA = m.status === 'done' && !m.draw && m.winner === m.a;
  const winnerB = m.status === 'done' && !m.draw && m.winner === m.b;
  // Casillas de entrada (primera ronda) donde se puede soltar a alguien; los BYE solo si se permite.
  const slotFor = (src, side) => (canDrag && (src?.t === 'p' || (allowBye && src?.t === 'bye')) ? `${m.id}:${side}` : null);
  const live = isLive(m);
  const border = live ? 'border-red-500' : m.status === 'ready' ? 'border-cyan-400/50' : m.status === 'done' ? 'border-slate-600' : 'border-slate-800';

  return (
    <div
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={clickable ? () => onOpen?.(m) : undefined}
      onKeyDown={clickable ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen?.(m)) : undefined}
      style={fixed ? { left: x, top: y, width: CARD_W, height: CARD_H } : undefined}
      className={`${fixed ? 'absolute' : 'relative'} select-none overflow-hidden rounded-xl border bg-slate-900/90 shadow-sm ${border} ${
        clickable ? `cursor-pointer ${live ? 'hover:border-red-400' : 'hover:border-cyan-300'} focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300` : ''
      } ${dim ? 'opacity-45' : ''}`}
      aria-label={clickable ? `Partido ${m.id}: abrir marcador` : undefined}
    >
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/50 px-2.5 py-[1px] font-mono text-[10px] text-slate-500">
        <span>
          {m.id}
          {m.bo > 1 && <span className="ml-1.5 text-slate-600">Bo{m.bo}</span>}
        </span>
        <span>
          {live && <span className="font-bold text-red-400 motion-safe:animate-pulse">● en juego</span>}
          {m.status === 'ready' && !live && (onStart && !readOnly ? (
            // Atajo solo para ratón/táctil: quien usa teclado o lector de pantalla inicia el match desde el marcador (Enter).
            <span
              aria-hidden="true"
              data-start={m.id}
              onClick={(e) => { e.stopPropagation(); onStart(m); }}
              className="cursor-pointer rounded bg-cyan-500 px-1.5 font-bold text-slate-950 hover:bg-cyan-300"
            >
              <Icon name="play" className="h-2.5 w-2.5" /> Iniciar
            </span>
          ) : (
            <span className="text-cyan-300">● por jugar</span>
          ))}
          {m.status === 'done' && m.draw && 'empate'}
          {m.forfeit && <span className="text-red-300">forfeit</span>}
          {m.status === 'skipped' && 'no necesario'}
        </span>
      </div>
      <Row id={m.a} score={m.scoreA} isWinner={winnerA} isLoser={winnerB} names={names} seeds={seeds} colors={colors} active={hlA} setHl={setHl} pending={slotLabel(m.srcA, m)} draw={m.draw} slot={slotFor(m.srcA, 'a')} grab={canDrag} drop={dropA} dq={dqA} calls={m.a ? callsOf(m, m.a) : 0} ff={m.forfeit ? (m.forfeit === 'a' ? 'dq' : 'win') : null} />
      <div className="h-px bg-slate-800" />
      <Row id={m.b} score={m.scoreB} isWinner={winnerB} isLoser={winnerA} names={names} seeds={seeds} colors={colors} active={hlB} setHl={setHl} pending={slotLabel(m.srcB, m)} draw={m.draw} slot={slotFor(m.srcB, 'b')} grab={canDrag} drop={dropB} dq={dqB} calls={m.b ? callsOf(m, m.b) : 0} ff={m.forfeit ? (m.forfeit === 'b' ? 'dq' : 'win') : null} />
    </div>
  );
}

export default memo(MatchCard);
