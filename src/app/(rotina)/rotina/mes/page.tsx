import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ChevronRight } from 'lucide-react';
import { addDays, formatDateRange, formatLongDate, formatMonthYear } from '@/lib/dates';
import { shortDay } from '@/lib/rotina/format';
import { addMonths, isMonthKey, monthOf, monthRange, parseMonthKey, weekStartOf } from '@/lib/weeks';
import { monthView } from '@/lib/rotina/plan';
import { loadRotina, rotinaPage } from '@/lib/rotina/server';
import { RotinaHeader } from '@/components/rotina/RotinaHeader';
import { RotinaMonthCalendar } from '@/components/rotina/RotinaMonthCalendar';
import { RotinaRing } from '@/components/rotina/RotinaRing';
import { RotinaChecklist, type RotinaChecklistSection } from '@/components/rotina/RotinaChecklist';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rotina');
  return { title: `${t('month.title')} · ${t('name')}`, robots: { index: false } };
}

const mk = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}`;

/** Rotina · mês (`?m=AAAA-MM`): calendário com o progresso de cada dia, o que é do mês, as datas marcadas e as semanas. */
export default async function RotinaMonthPage({ searchParams }: { searchParams: { m?: string } }) {
  const { userId, today, locale } = await rotinaPage();
  const { year, month } = searchParams.m && isMonthKey(searchParams.m) ? parseMonthKey(searchParams.m) : monthOf(today);
  const { from, to } = monthRange(year, month);
  const lastWeekEnd = addDays(weekStartOf(to), 6);
  const [t, ctx] = await Promise.all([getTranslations('rotina'), loadRotina(userId, weekStartOf(from), lastWeekEnd)]);
  const v = monthView(ctx, year, month);
  const prev = addMonths(year, month, -1);
  const next = addMonths(year, month, 1);
  const isCurrent = mk(year, month) === today.slice(0, 7);

  const sections: RotinaChecklistSection[] = [];
  if (v.flexible.length > 0) {
    sections.push({ key: 'flex', title: t('sections.month'), hint: t('sections.monthHint'), tone: 'month', items: v.flexible, showCount: true });
  }
  if (v.dated.length > 0) {
    sections.push({
      key: 'dated',
      title: t('month.dated'),
      tone: 'day',
      items: v.dated.map((i) => ({ ...i, when: shortDay(i.occurrence, locale) })),
      showCount: true,
    });
  }

  return (
    <>
      <RotinaHeader
        title={formatMonthYear(year, month, locale)}
        count={v.count}
        countLabel={t('progressLabel', { done: v.count.done, total: v.count.total })}
        prev={{ href: `/rotina/mes?m=${mk(prev.year, prev.month)}`, label: t('month.prev') }}
        next={{ href: `/rotina/mes?m=${mk(next.year, next.month)}`, label: t('month.next') }}
        current={isCurrent ? null : { href: '/rotina/mes', label: t('month.thisMonth') }}
      />
      <RotinaMonthCalendar
        year={year}
        month={month}
        days={v.days}
        today={today}
        weekdayLabels={[0, 1, 2, 3, 4, 5, 6].map((d) => t(`weekdays.letter.${d}`))}
        dayLabel={(date, c) => `${formatLongDate(date, locale)} · ${t('progressLabel', { done: c.done, total: c.total })}`}
      />
      {sections.length > 0 && <RotinaChecklist key={mk(year, month)} sections={sections} today={today} />}
      {v.weeks.length > 0 && (
        <section aria-labelledby="rotina-month-weeks">
          <h2 id="rotina-month-weeks" className="mg-rotina-board__heading">
            {t('month.weeks')}
          </h2>
          <p className="mg-rotina-board__hint">{t('month.weeksHint')}</p>
          <ul className="mg-rotina-group">
            {v.weeks.map((w) => (
              <li key={w.start}>
                <Link href={`/rotina/semana?s=${w.start}`} className="mg-rotina-group__row">
                  <RotinaRing count={w.count} size="sm" />
                  <span className="mg-rotina-group__label">{formatDateRange(w.start, addDays(w.start, 6), locale)}</span>
                  <span className="mg-rotina-group__value">{t('progress', { done: w.count.done, total: w.count.total })}</span>
                  <ChevronRight size={18} strokeWidth={2} className="mg-rotina-group__chevron" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {v.count.total === 0 && <p className="mg-rotina-board__empty">{t('month.empty')}</p>}
    </>
  );
}
