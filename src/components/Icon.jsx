/* Iconos planos (SVG, sin dependencias) que sustituyen a los emojis. Heredan el color del texto (`currentColor`);
   solo las medallas llevan color propio. Decorativos: el texto del botón ya dice qué hace. */
const P = {
  dice: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="4.5" fill="currentColor" />
      <g fill="#0a0a0d"><circle cx="8.5" cy="8.5" r="1.7" /><circle cx="15.5" cy="8.5" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="8.5" cy="15.5" r="1.7" /><circle cx="15.5" cy="15.5" r="1.7" /></g>
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.6" fill="currentColor" />
      <path d="M2 20c0-3.9 3.1-6.5 7-6.5s7 2.6 7 6.5z" fill="currentColor" />
      <circle cx="17" cy="9" r="2.8" fill="currentColor" opacity=".7" />
      <path d="M17.5 14c2.7.2 4.5 2.2 4.5 5.2h-4.2c0-2-.5-3.8-1.6-5.2z" fill="currentColor" opacity=".7" />
    </>
  ),
  link: (
    <g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
      <path d="M10.5 13.5a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M13.5 10.5a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </g>
  ),
  edit: (
    <>
      <path d="M3 17.3V21h3.7L18.6 9.1l-3.7-3.7z" fill="currentColor" />
      <path d="M20.4 7.3a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.5 1.5 3.7 3.7z" fill="currentColor" opacity=".7" />
    </>
  ),
  move: (
    <path fill="currentColor" d="M12 2l3.6 3.9h-2.4v5.3h5.3V8.8L22.4 12l-3.9 3.2v-2.4h-5.3v5.3h2.4L12 22l-3.6-3.9h2.4v-5.3H5.5v2.4L1.6 12l3.9-3.2v2.4h5.3V5.9H8.4z" />
  ),
  full: (
    <g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </g>
  ),
  undo: (
    <g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 4L3.5 8.5 8 13" />
      <path d="M4 8.5h10a6 6 0 0 1 0 12h-4" />
    </g>
  ),
  play: <path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z" fill="currentColor" />,
  close: (
    <g fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></g>
  ),
  download: (
    <g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />
    </g>
  ),
  grip: (
    <g fill="currentColor">
      {[8, 16].flatMap((x) => [5, 12, 19].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.8" />))}
    </g>
  ),
};

export default function Icon({ name, className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={`inline-block shrink-0 align-[-0.15em] ${className}`} aria-hidden="true" focusable="false">
      {P[name]}
    </svg>
  );
}

/* Medalla plana 1.º / 2.º / 3.º (oro KOA, plata, bronce) con el número en el centro. */
const MEDAL = { 1: ['#feba17', '#c98a00'], 2: ['#d4d4dc', '#9a9aa6'], 3: ['#e0875a', '#a8552e'] };
export function Medal({ place, className = 'h-9 w-9' }) {
  const [face, edge] = MEDAL[place] ?? MEDAL[3];
  return (
    <svg viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden="true" focusable="false">
      <path d="M9 2h5l2 8-5 2z" fill="#ef2b2b" />
      <path d="M23 2h-5l-2 8 5 2z" fill="#9a1c1c" />
      <circle cx="16" cy="21" r="9" fill={face} stroke={edge} strokeWidth="2" />
      <circle cx="16" cy="21" r="5.8" fill="none" stroke={edge} strokeWidth="1" opacity=".55" />
      <text x="16" y="25" textAnchor="middle" fontSize="10" fontWeight="800" fill="#0a0a0d" fontFamily="'Barlow Condensed', sans-serif">{place}</text>
    </svg>
  );
}
