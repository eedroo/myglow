import type { RotinaCount } from '@/lib/rotina/types';

/** Anel de progresso (feitas / total). `size="sm"` para os dias do calendário. */
export function RotinaRing({ count, label, size = 'md' }: { count: RotinaCount; label?: string; size?: 'sm' | 'md' }) {
  const r = 16;
  const c = 2 * Math.PI * r;
  const ratio = count.total > 0 ? count.done / count.total : 0;
  const full = count.total > 0 && count.done >= count.total;
  return (
    <span
      className={`mg-rotina-ring mg-rotina-ring--${size}${full ? ' mg-rotina-ring--full' : ''}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox="0 0 40 40" className="mg-rotina-ring__svg">
        <circle className="mg-rotina-ring__track" cx="20" cy="20" r={r} />
        <circle className="mg-rotina-ring__fill" cx="20" cy="20" r={r} strokeDasharray={c} strokeDashoffset={c * (1 - ratio)} />
      </svg>
      {size === 'md' && (
        <span className="mg-rotina-ring__text">
          {count.done}/{count.total}
        </span>
      )}
    </span>
  );
}
