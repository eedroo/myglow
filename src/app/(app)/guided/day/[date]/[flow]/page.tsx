import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { auth } from '@/auth';
import { addDays, formatLongDate, isDateISO, toDbDate } from '@/lib/dates';
import { db } from '@/lib/db';
import { getDailySky } from '@/lib/astro/sky';
import { getDailyEntry, getReadingChoice } from '@/lib/daily/queries';
import { getDayReading } from '@/lib/ai/queries';
import { isWindowOpen, xpWindow } from '@/lib/xp/rules';
import { flowFromRoute } from '@/lib/guided/flows';
import { guidedUser } from '@/lib/guided/server';
import { isAppLocale } from '@/i18n/locales';
import { DailyReadingCard } from '@/components/reading/DailyReadingCard';
import { RitualTodayCard } from '@/components/reading/RitualTodayCard';
import { StepIntro } from '@/components/guided/StepIntro';
import { GuidedDayRunner } from '@/components/guided/GuidedRunner';
import { recapAfterMorning } from '@/lib/recap/server';
import { ritualDay } from '@/lib/rituals/server';
import { ownOrb } from '@/lib/friends/queries';

export async function generateMetadata({ params }: { params: { flow: string } }): Promise<Metadata> {
  const flow = flowFromRoute('day', params.flow);
  if (!flow) return {};
  const t = await getTranslations('guided');
  return { title: t(`flows.${flow}.label`) };
}

/** Diário no modo guiado: só hoje e ontem (ontem enquanto a janela do Glow do dia estiver aberta). */
/** Para onde volta ao fechar quando vem de outro sítio (só o resumo de uma sessão de treino). */
const BACK_RE = /^\/body\/sessions\/[\w-]+\?done=1$/;

export default async function GuidedDayRoute({ params, searchParams }: { params: { date: string; flow: string }; searchParams: { back?: string } }) {
  const session = await auth();
  if (!session?.user) redirect('/login');
  const flow = flowFromRoute('day', params.flow);
  if (!flow) notFound();
  const g = await guidedUser(session.user.id);
  if (!g) redirect('/login');
  const { date } = params;
  const yesterdayOk = isDateISO(date) && date === addDays(g.today, -1) && isWindowOpen(xpWindow('DAY_MORNING', date, g.user.timezone), new Date());
  if (!isDateISO(date) || (date !== g.today && !yesterdayOk)) redirect('/today');

  const [entry, rawLocale, t, ta] = await Promise.all([getDailyEntry(session.user.id, date), getLocale(), getTranslations('guided'), getTranslations('astro')]);
  const locale = isAppLocale(rawLocale) ? rawLocale : 'pt-PT';
  // F18: a leitura do dia aparece na manhã (com a pergunta agora ou à noite) ou no fecho do dia, se ficou para a noite.
  const choice = await getReadingChoice(session.user.id, date);
  const readingAtNight = flow === 'DAY_NIGHT' && choice === 'NIGHT';
  const reading = flow === 'DAY_MORNING' || readingAtNight ? await getDayReading(session.user.id, date) : null;
  // Manhã: a intenção parte do que ficou escrito para hoje no planner da Semana.
  const morning = flow === 'DAY_MORNING';
  // N5: na manhã e na noite, os hábitos do ritual (um passo cada) e a esfera da pessoa para o timer.
  const ritualSlot = flow === 'DAY_MORNING' ? 'MORNING' : flow === 'DAY_NIGHT' ? 'NIGHT' : null;
  const [ritualHabits, orb] = ritualSlot
    ? await Promise.all([ritualDay(session.user.id, ritualSlot, date), ownOrb(session.user.id).catch(() => null)])
    : [null, null];
  const [planNote, recapAfter] = await Promise.all([
    morning ? db.weekDayNote.findFirst({ where: { date: toDbDate(date), week: { userId: session.user.id } }, select: { text: true } }) : null,
    // Domingo e dia 1: no fim da manhã, a retrospectiva do período que passou.
    morning && date === g.today ? recapAfterMorning(session.user.id, date).catch(() => null) : null,
  ]);
  const sky = getDailySky(date, g.user.timezone);
  const moon = `${ta(`phases.${sky.moon.phase}`)} · ${ta(`signs.${sky.moon.signAtNoon}`)}`;
  const intro = {
    DAY_MORNING: { icon: 'sun' as const, title: t('intro.morning.title', { name: g.firstName }), cta: t('intro.morning.cta') },
    DAY_BODY: { icon: 'stretch' as const, title: t('intro.body.title'), cta: t('intro.body.cta') },
    DAY_NIGHT: { icon: 'moon-crescent' as const, title: t('intro.night.title'), cta: t('intro.night.cta') },
  }[flow as 'DAY_MORNING' | 'DAY_BODY' | 'DAY_NIGHT'];

  return (
    <GuidedDayRunner
      flow={flow}
      date={date}
      periodKey={date}
      routeBase={`/guided/day/${date}`}
      initial={entry}
      ctx={{ ...g.ctx, readingAtNight }}
      readingChoice={choice}
      ritualHabits={ritualHabits?.habits}
      ritualDoneIds={ritualHabits?.doneIds}
      orb={orb}
      planNote={planNote?.text.trim() || undefined}
      recapAfter={recapAfter}
      closeHref={searchParams.back && BACK_RE.test(searchParams.back) ? searchParams.back : date === g.today ? '/today' : `/day/${date}`}
      intro={<StepIntro icon={intro.icon} eyebrow={formatLongDate(date, locale)} title={intro.title} lines={[moon]} cta={intro.cta} />}
      {...(reading && {
        reading: { node: <DailyReadingCard personal={reading.personal} pending={reading.pending} />, pending: reading.personal.status !== 'ready' },
        ritual: flow === 'DAY_MORNING' && reading.ritualToday ? <RitualTodayCard ritual={reading.ritualToday} locale={locale} /> : undefined,
      })}
    />
  );
}
