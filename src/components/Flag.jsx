/* Banderita de «llamado». `on` = encendida (color del llamado) o apagada (contorno gris, para mostrar lo que falta). */
export default function Flag({ on = true, className = 'h-3.5 w-3' }) {
  return (
    <svg viewBox="0 0 12 14" className={className} aria-hidden="true" focusable="false">
      <path d="M2 1v12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <path d="M2.6 1.6h7.6l-2 2.6 2 2.6H2.6z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

/* Fila de CALLS_TO_DQ banderitas con `n` encendidas. Rojo al llegar al máximo. */
export function Flags({ n, max = 3, className = '' }) {
  const hot = n >= max ? 'text-red-400' : 'text-amber-300';
  return (
    <span className={`inline-flex shrink-0 items-center gap-px ${className}`}>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={hot}>
          <Flag />
        </span>
      ))}
    </span>
  );
}
