'use client';

import { useTranslations } from 'next-intl';
import { MagicIcon } from '@/components/ui/MagicIcon';
import type { MagicIconName } from '@/lib/icons';
import type { RecapSlideProps } from './RecapSlideView';
import { RecapDelta } from './RecapDelta';

/** Rituais da manhã e da noite e banimentos, comparados com o período anterior. */
export function RecapRituals({ slide, kind, locale }: RecapSlideProps<'rituals'>) {
  const t = useTranslations('recap.rituals');
  const banishes = slide.morningBanish.done + slide.nightBanish.done;
  const p = slide.prev;
  const rows: { key: string; icon: MagicIconName; value: string; current: number; prev: number | null }[] = [];
  if (slide.morningRitual.done > 0 || (p?.morningRitual ?? 0) > 0)
    rows.push({ key: 'morning', icon: 'sun', value: t('count', { done: slide.morningRitual.done, of: slide.morningRitual.of }), current: slide.morningRitual.done, prev: p?.morningRitual ?? null });
  if (slide.nightRitual.done > 0 || (p?.nightRitual ?? 0) > 0)
    rows.push({ key: 'night', icon: 'moon-crescent', value: t('count', { done: slide.nightRitual.done, of: slide.nightRitual.of }), current: slide.nightRitual.done, prev: p?.nightRitual ?? null });
  if (banishes > 0 || (p?.banish ?? 0) > 0) rows.push({ key: 'banish', icon: 'candle', value: String(banishes), current: banishes, prev: p?.banish ?? null });
  return (
    <div className="mg-recap-rituals">
      <h2 className="mg-recap-slide__title">{t('title')}</h2>
      <ul className="mg-recap-list">
        {rows.map((r) => (
          <li key={r.key} className="mg-recap-list__item">
            <MagicIcon name={r.icon} size="md" decorative />
            <span className="mg-recap-list__label">{t(r.key)}</span>
            <span className="mg-recap-list__nums">
              <span className="mg-recap-list__value">{r.value}</span>
              <RecapDelta current={r.current} prev={r.prev} kind={kind} locale={locale} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
