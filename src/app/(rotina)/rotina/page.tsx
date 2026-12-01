import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { addDays, formatLongDate, isDateISO, type DateISO } from '@/lib/dates';
import { shortDay, weekdayTitle } from '@/lib/rotina/format';
import { monthOf, monthRange, weekStartOf } from '@/lib/weeks';
import { checksRange, dayView, monthRemaining, monthView, weekRemaining, weekView } from '@/lib/rotina/plan';
import { loadRotina, rotinaPage } from '@/lib/rotina/server';
import type { RotinaDayPart } from '@/lib/rotina/types';
import { RotinaHeader } from '@/components/rotina/RotinaHeader';
import { RotinaSmartCards } from '@/components/rotina/RotinaSmartCards';
import { RotinaChecklist, type RotinaChecklistSection } from '@/components/rotina/RotinaChecklist';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rotina');
  return { title: t('name'), robots: { index: false } };
}

const TONE: Record<RotinaDayPart, RotinaChecklistSection['tone']> = {
  MORNING: 'morning',
  AFTERNOON: 'afternoon',
  EVENING: 'evening',
  ANYTIME: 'anytime',
};

/** Rotina · dia (`?d=AAAA-MM-DD`, hoje por defeito): manhã, tarde, noite, a qualquer hora + semana e mês. */
export default async function RotinaDayPage({ searchParams }: { searchParams: { d?: string } }) {
  const { userId, today, locale } = await rotinaPage();
  const date: DateISO = searchParams.d && isDateISO(searchParams.d) ? searchParams.d : today;
  const t = await getTranslations('rotina');

  const { year, month } = monthOf(date);
  const weekEnd = addDays(weekStartOf(date), 6);
  const monthEnd = monthRange(year, month).to;
  const { from } = checksRange(date, date);
  const ctx = await loadRotina(userId, from, weekEnd > monthEnd ? weekEnd : monthEnd);

  if (ctx.lists.length === 0) {
    return (
      <>
        <RotinaHeader title={t('today.title')} subtitle={formatLongDate(date, locale)} />
        <div className="mg-rotina-empty">
          <h2 className="mg-rotina-empty__title">{t('start.title')}</h2>
          <p className="mg-rotina-empty__body">{t('start.body')}</p>
          <Link href="/rotina/listas" className="mg-rotina-pill mg-rotina-pill--strong">
            {t('start.cta')}
          </Link>
        </div>
      </>
    );
  }

  const day = dayView(ctx, date, today);
  const week = weekView(ctx, date);
  const monthV = monthView(ctx, year, month);
  const left = (c: { done: number; total: number }) => c.total - c.done;
  const isToday = date === today;

  const sections: RotinaChecklistSection[] = [];
  if (day.overdue.length > 0) {
    sections.push({
      key: 'overdue',
      title: t('sections.overdue'),
      hint: t('sections.overdueHint'),
      tone: 'overdue',
      items: day.overdue.map((i) => ({ ...i, when: shortDay(i.occurrence, locale) })),
    });
  }
  for (const p of day.parts) sections.push({ key: p.part, title: t(`parts.${p.part}`), tone: TONE[p.part], items: p.items, showCount: true, date });
  if (day.week.length > 0) sections.push({ key: 'week', title: t('sections.week'), hint: t('sections.weekHint'), tone: 'week', items: day.week, showCount: true });
  if (day.month.length > 0) sections.push({ key: 'month', title: t('sections.month'), hint: t('sections.monthHint'), tone: 'month', items: day.month, showCount: true });

  return (
    <>
      <RotinaHeader
        title={isToday ? t('today.title') : weekdayTitle(date, locale)}
        subtitle={formatLongDate(date, locale)}
        count={day.count}
        countLabel={t('progressLabel', { done: day.count.done, total: day.count.total })}
        prev={{ href: `/rotina?d=${addDays(date, -1)}`, label: t('today.prev') }}
        next={{ href: `/rotina?d=${addDays(date, 1)}`, label: t('today.next') }}
        current={isToday ? null : { href: '/rotina', label: t('today.title') }}
      />
      <RotinaSmartCards
        cards={[
          { key: 'today', href: `/rotina?d=${date}`, label: isToday ? t('cards.today') : t('cards.day'), value: left(day.count) },
          { key: 'week', href: `/rotina/semana?s=${week.start}`, label: t('cards.week'), value: weekRemaining(week, date) },
          { key: 'month', href: `/rotina/mes?m=${date.slice(0, 7)}`, label: t('cards.month'), value: monthRemaining(monthV, date) },
          { key: 'lists', href: '/rotina/listas', label: t('cards.lists'), value: ctx.lists.length },
        ]}
      />
      {day.count.total > 0 && day.count.done === day.count.total && <p className="mg-rotina-done">{t('today.allDone')}</p>}
      {sections.length === 0 ? <p className="mg-rotina-board__empty">{t('today.empty')}</p> : <RotinaChecklist key={date} sections={sections} today={today} />}
    </>
  );
}
