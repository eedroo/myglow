import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { auth } from '@/auth';
import { addDays, isDateISO } from '@/lib/dates';
import { getDailyEntry } from '@/lib/daily/queries';
import { isWindowOpen, xpWindow } from '@/lib/xp/rules';
import { guidedUser } from '@/lib/guided/server';
import { ritualDay } from '@/lib/rituals/server';
import { RitualPlayer } from '@/components/rituals/RitualPlayer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('rituals');
  return { title: t('title') };
}

/** Para onde volta ao fechar quando vem de outro sítio: o modo guiado do dia ou a página dos hábitos. */
const BACK_RE = /^\/(guided\/day\/\d{4}-\d{2}-\d{2}\/(morning|night)|rituals(\?slot=(morning|night))?)$/;

/** N5: o ritual da manhã ou da noite em follow along. Só hoje e ontem (como o modo guiado). */
export default async function RitualPlayerRoute({ params, searchParams }: { params: { date: string; slot: string }; searchParams: { back?: string } }) {
  const session = await auth();
  if (!session?.user) redirect('/login');
  const slot = params.slot === 'morning' ? 'MORNING' : params.slot === 'night' ? 'NIGHT' : null;
  if (!slot) redirect('/today');
  const g = await guidedUser(session.user.id);
  if (!g) redirect('/login');
  const { date } = params;
  const yesterdayOk = isDateISO(date) && date === addDays(g.today, -1) && isWindowOpen(xpWindow('DAY_MORNING', date, g.user.timezone), new Date());
  if (!isDateISO(date) || (date !== g.today && !yesterdayOk)) redirect('/today');

  const [day, entry] = await Promise.all([ritualDay(session.user.id, slot, date), getDailyEntry(session.user.id, date)]);
  const back = searchParams.back && BACK_RE.test(searchParams.back) ? searchParams.back : date === g.today ? '/today' : `/day/${date}`;
  const editHref = `/rituals?slot=${params.slot}`;
  if (day.habits.length === 0) redirect(editHref);

  return (
    <RitualPlayer
      slot={slot}
      date={date}
      habits={day.habits}
      doneIds={day.doneIds}
      banishName={(slot === 'MORNING' ? entry.morningBanishName : entry.nightBanishName) ?? ''}
      closeHref={back}
      editHref={editHref}
    />
  );
}
