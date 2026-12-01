'use client';

import { useTranslations } from 'next-intl';
import type { DateISO } from '@/lib/dates';
import { weekdayOf } from '@/lib/rotina/recurrence';
import type { RotinaFrequency } from '@/lib/rotina/types';

interface RuleLike {
  frequency: RotinaFrequency;
  interval: number;
  weekdays: number[];
  monthDay: number | null;
  minutes?: number | null;
}

/** Texto curto da repetição: "Toda semana · seg, qua", "A cada 2 semanas · qualquer dia", "Todo mês · dia 15". */
export function useRotinaLabels() {
  const t = useTranslations('rotina');
  const weekday = (d: number) => t(`weekdays.short.${d}`);

  const recurrence = (r: RuleLike): string => {
    const n = Math.max(1, r.interval);
    if (r.frequency === 'DAILY') return n === 1 ? t('recurrence.daily') : t('recurrence.everyNDays', { n });
    if (r.frequency === 'WEEKLY') {
      const base = n === 1 ? t('recurrence.weekly') : t('recurrence.everyNWeeks', { n });
      const days = r.weekdays.length === 7 ? t('recurrence.everyDay') : r.weekdays.length ? r.weekdays.map(weekday).join(', ') : t('recurrence.anyDay');
      return `${base} · ${days}`;
    }
    const base = n === 1 ? t('recurrence.monthly') : t('recurrence.everyNMonths', { n });
    return `${base} · ${r.monthDay ? t('recurrence.onDay', { n: r.monthDay }) : t('recurrence.anyDay')}`;
  };

  const meta = (r: RuleLike): string =>
    [recurrence(r), r.minutes ? t('recurrence.minutes', { n: r.minutes }) : null].filter(Boolean).join(' · ');

  /** "qui 3" / "Thu 3". */
  const dayLabel = (date: DateISO): string => `${weekday(weekdayOf(date))} ${Number(date.slice(8))}`;

  return { recurrence, meta, weekday, dayLabel };
}
