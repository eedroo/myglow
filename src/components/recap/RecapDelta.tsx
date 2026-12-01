'use client';

import { useTranslations } from 'next-intl';
import type { RecapKindKey } from '@/lib/recap/period';

/**
 * Comparação com o período anterior: "▲ 2 vs a semana passada", "▼ 1 vs o mês passado" ou "igual à semana passada".
 * Subir fica a verde; descer e igual ficam neutros (sem castigo). Sem valor anterior, não aparece.
 */
export function RecapDelta({ current, prev, kind, locale, decimals = 0 }: { current: number | null; prev: number | null | undefined; kind: RecapKindKey; locale: string; decimals?: number }) {
  const t = useTranslations('recap.delta');
  if (current === null || prev === null || prev === undefined) return null;
  const factor = 10 ** decimals;
  const diff = Math.round((current - prev) * factor) / factor;
  const period = kind === 'WEEK' ? 'week' : 'month';
  if (diff === 0) return <span className="mg-recap-delta mg-recap-delta--same">{t(`same.${period}`)}</span>;
  const n = new Intl.NumberFormat(locale, { maximumFractionDigits: decimals }).format(Math.abs(diff));
  return (
    <span className={`mg-recap-delta mg-recap-delta--${diff > 0 ? 'up' : 'down'}`}>
      <span aria-hidden="true">{diff > 0 ? '▲' : '▼'}</span> {t(`${diff > 0 ? 'up' : 'down'}.${period}`, { n })}
    </span>
  );
}
