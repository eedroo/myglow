import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { RotinaCount } from '@/lib/rotina/types';
import { RotinaRing } from './RotinaRing';

interface RotinaHeaderProps {
  title: string;
  subtitle?: string;
  count?: RotinaCount;
  countLabel?: string;
  prev?: { href: string; label: string };
  next?: { href: string; label: string };
  /** Atalho para voltar ao período actual (só quando não se está nele). */
  current?: { href: string; label: string } | null;
}

/** Título grande (como o app Lembretes), navegação anterior/seguinte e o anel do progresso. */
export function RotinaHeader({ title, subtitle, count, countLabel, prev, next, current }: RotinaHeaderProps) {
  return (
    <header className="mg-rotina-header">
      <div className="mg-rotina-header__row">
        <div className="mg-rotina-header__text">
          <h1 className="mg-rotina-header__title">{title}</h1>
          {subtitle && <p className="mg-rotina-header__subtitle">{subtitle}</p>}
        </div>
        {count && count.total > 0 && <RotinaRing count={count} label={countLabel} />}
      </div>
      {(prev || next) && (
        <div className="mg-rotina-header__nav">
          {prev && (
            <Link href={prev.href} className="mg-rotina-header__step" aria-label={prev.label}>
              <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
            </Link>
          )}
          {current && (
            <Link href={current.href} className="mg-rotina-header__current">
              {current.label}
            </Link>
          )}
          {next && (
            <Link href={next.href} className="mg-rotina-header__step" aria-label={next.label}>
              <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
