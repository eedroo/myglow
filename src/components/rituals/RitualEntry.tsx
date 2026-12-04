'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ListChecks } from 'lucide-react';

/** Debaixo do check do ritual: os hábitos do ritual (no passo a passo, cada hábito vira um passo, com timer). */
export function RitualEntry({ slot }: { slot: 'morning' | 'night' }) {
  const t = useTranslations('rituals');
  return (
    <div className="mg-ritual-entry">
      <Link href={`/rituals?slot=${slot}`} className="mg-ritual-entry__link">
        <ListChecks size={14} aria-hidden="true" /> {t('manage')}
      </Link>
    </div>
  );
}
