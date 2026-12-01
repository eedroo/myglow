'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Play } from 'lucide-react';

/** Debaixo do check do ritual: fazer o ritual passo a passo (com os hábitos e os timers) ou editar os hábitos. */
export function RitualEntry({ date, slot, back }: { date: string; slot: 'morning' | 'night'; back?: string }) {
  const t = useTranslations('rituals');
  const query = back ? `?back=${encodeURIComponent(back)}` : '';
  return (
    <div className="mg-ritual-entry">
      <Link href={`/ritual/${date}/${slot}${query}`} className="mg-ritual-entry__link mg-ritual-entry__link--play">
        <Play size={14} aria-hidden="true" /> {t('start')}
      </Link>
      <Link href={`/rituals?slot=${slot}`} className="mg-ritual-entry__link">
        {t('manage')}
      </Link>
    </div>
  );
}
