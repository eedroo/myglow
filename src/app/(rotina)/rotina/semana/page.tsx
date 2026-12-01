import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { addDays, formatDateRange, formatDayMonth, isDateISO } from '@/lib/dates';
import { weekdayTitle } from '@/lib/rotina/format';
import { weekStartOf } from '@/lib/weeks';
import { weekView } from '@/lib/rotina/plan';
import { monthStartOf } from '@/lib/rotina/recurrence';
import { loadRotina, rotinaPage } from '@/lib/rotina/server';
import { RotinaHeader } from '@/components/rotina/RotinaHeader';
import { RotinaChecklist, type RotinaChecklistSection } from '@/components/rotina/RotinaChecklist';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rotina');
  return { title: `${t('week.title')} · ${t('name')}`, robots: { index: false } };
}

/** Rotina · semana (`?s=domingo`): o que é da semana (qualquer dia) e os 7 dias, domingo a sábado. */
export default async function RotinaWeekPage({ searchParams }: { searchParams: { s?: string } }) {
  const { userId, today, locale } = await rotinaPage();
  const start = weekStartOf(searchParams.s && isDateISO(searchParams.s) ? searchParams.s : today);
  const end = addDays(start, 6);
  const [t, ctx] = await Promise.all([getTranslations('rotina'), loadRotina(userId, monthStartOf(start), end)]);
  const v = weekView(ctx, start);
  const current = weekStartOf(today);

  const sections: RotinaChecklistSection[] = [];
  if (v.flexible.length > 0) {
    sections.push({ key: 'flex', title: t('sections.week'), hint: t('sections.weekHint'), tone: 'week', items: v.flexible, showCount: true });
  }
  for (const d of v.days) {
    if (d.items.length === 0) continue;
    sections.push({
      key: d.date,
      title: `${d.date === today ? t('today.title') : weekdayTitle(d.date, locale)} · ${formatDayMonth(d.date, locale)}`,
      tone: d.date === today ? 'today' : 'day',
      href: `/rotina?d=${d.date}`,
      items: d.items,
      showCount: true,
      date: d.date,
    });
  }

  return (
    <>
      <RotinaHeader
        title={start === current ? t('week.thisWeek') : t('week.title')}
        subtitle={formatDateRange(start, end, locale)}
        count={v.count}
        countLabel={t('progressLabel', { done: v.count.done, total: v.count.total })}
        prev={{ href: `/rotina/semana?s=${addDays(start, -7)}`, label: t('week.prev') }}
        next={{ href: `/rotina/semana?s=${addDays(start, 7)}`, label: t('week.next') }}
        current={start === current ? null : { href: '/rotina/semana', label: t('week.thisWeek') }}
      />
      {sections.length === 0 ? (
        <p className="mg-rotina-board__empty">{t('week.empty')}</p>
      ) : (
        <RotinaChecklist key={start} sections={sections} today={today} compact />
      )}
    </>
  );
}
