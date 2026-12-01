import 'server-only';
import type { SectionKey } from '@/lib/guided/sections';
import { loadJourney } from '@/lib/journey/server';
import { db } from '@/lib/db';
import { dayBoundsUtc, fromDbDate, toDbDate } from '@/lib/dates';
import { parseMonthKey, weeksOfMonth } from '@/lib/weeks';
import { PROGRESS_SELECT } from '@/lib/daily/progress';
import { computePeriodStats } from '@/lib/stats/period';
import { getMoonEvents } from '@/lib/astro/moonCalendar';
import { dbToAppLocale } from '@/i18n/locales';
import type { RecapPeriod } from '@/lib/recap/period';
import { guideNumbers, type GuideNumbers, type RawGuideData, type RawPeriodText } from './input';
import type { PeriodStats } from '@/lib/stats/period';
import type { DateISO } from '@/lib/dates';
import { guideReportSchema } from './schema';
import { getEntitlements } from '@/lib/entitlements/server';
import { addDays } from '@/lib/dates';

/**
 * Recolha dos dados do Guia (F14). Lê só os campos de que precisa; o filtro final do que segue para a IA
 * é `buildGuideInput` (input.ts). Nunca lê nome, email, peso nem o perfil de nascimento.
 */
export interface GuideData {
  raw: RawGuideData;
  hasWellbeingConsent: boolean;
  /** F19: secções desbloqueadas na jornada (os campos bloqueados não seguem para a IA). */
  available?: Set<SectionKey>;
}

const prevKey = (p: RecapPeriod) => (p.kind === 'WEEK' ? p.prev.from : p.prev.from.slice(0, 7));

/** Só números de um período (sem nenhum texto do diário): estatísticas, Glow e lições. */
async function periodNumbersRaw(
  userId: string,
  from: DateISO,
  to: DateISO,
  tz: string,
  wellbeing: boolean,
): Promise<{ stats: PeriodStats; glowEarned: number; lessons: number }> {
  const [entries, xp, lessons] = await Promise.all([
    db.dailyEntry.findMany({ where: { userId, date: { gte: toDbDate(from), lte: toDbDate(to) } }, select: { date: true, ...PROGRESS_SELECT } }),
    db.xpEvent.aggregate({ where: { userId, periodStart: { gte: toDbDate(from), lte: toDbDate(to) } }, _sum: { points: true } }),
    db.lessonProgress.count({ where: { userId, completedAt: { gte: dayBoundsUtc(from, tz).start, lt: dayBoundsUtc(to, tz).end } } }),
  ]);
  const list = entries.map((e) => ({ ...e, date: fromDbDate(e.date) }));
  return { stats: computePeriodStats({ from, to, today: to, entries: list, wellbeing }), glowEarned: xp._sum.points ?? 0, lessons };
}

/** Para o ecrã do Guia: os números do período e do anterior, calculados pela app (a IA nunca dá números). */
export async function loadGuideNumbers(userId: string, period: RecapPeriod): Promise<{ current: GuideNumbers; previous: GuideNumbers } | null> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { timezone: true, wellbeingConsentAt: true } });
  if (!user) return null;
  const wellbeing = !!user.wellbeingConsentAt;
  const [cur, prev] = await Promise.all([
    periodNumbersRaw(userId, period.from, period.to, user.timezone, wellbeing),
    periodNumbersRaw(userId, period.prev.from, period.prev.to, user.timezone, wellbeing),
  ]);
  return {
    current: guideNumbers(cur.stats, cur.glowEarned, cur.lessons, wellbeing),
    previous: guideNumbers(prev.stats, prev.glowEarned, prev.lessons, wellbeing),
  };
}

export async function loadGuideData(userId: string, period: RecapPeriod): Promise<GuideData | null> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { locale: true, timezone: true, wellbeingConsentAt: true } });
  if (!user) return null;
  const tz = user.timezone;
  const wellbeing = !!user.wellbeingConsentAt;
  const fromDb = toDbDate(period.from);
  const toDb = toDbDate(period.to);
  const isWeek = period.kind === 'WEEK';
  const weekStarts = isWeek ? [period.from] : weeksOfMonth(parseMonthKey(period.key).year, parseMonthKey(period.key).month);

  const [entries, weeks, projects, month, xp, lessons, previous, prevNumbers] = await Promise.all([
    db.dailyEntry.findMany({ where: { userId, date: { gte: fromDb, lte: toDb } }, select: { date: true, ...PROGRESS_SELECT } }),
    db.week.findMany({
      where: { userId, startDate: { in: weekStarts.map(toDbDate) } },
      select: { startDate: true, intention: true, reflection: true, dayNotes: { select: { date: true, text: true } } },
    }),
    db.projectIntention.findMany({
      where: {
        userId,
        OR: [
          { period: 'WEEK', periodStart: { in: weekStarts.map(toDbDate) } },
          ...(isWeek ? [] : [{ period: 'MONTH' as const, periodStart: fromDb }]),
        ],
      },
      select: { period: true, periodStart: true, area: true, text: true },
    }),
    isWeek
      ? Promise.resolve(null)
      : db.month.findUnique({ where: { userId_year_month: { userId, ...parseMonthKey(period.key) } }, select: { intention: true, reflection: true } }),
    db.xpEvent.aggregate({ where: { userId, periodStart: { gte: fromDb, lte: toDb } }, _sum: { points: true } }),
    db.lessonProgress.count({
      where: { userId, completedAt: { gte: dayBoundsUtc(period.from, tz).start, lt: dayBoundsUtc(period.to, tz).end } },
    }),
    db.guideReport.findUnique({
      where: { userId_kind_periodKey: { userId, kind: period.kind, periodKey: prevKey(period) } },
      select: { status: true, payload: true },
    }),
    periodNumbersRaw(userId, period.prev.from, period.prev.to, tz, wellbeing),
  ]);

  const list = entries.map((e) => ({ ...e, date: fromDbDate(e.date) }));
  const weekRows = new Map(weeks.map((w) => [fromDbDate(w.startDate), w]));
  const projectsFor = (kind: 'WEEK' | 'MONTH', start: string) =>
    projects.filter((p) => p.period === kind && fromDbDate(p.periodStart) === start).map((p) => ({ area: p.area, text: p.text }));
  const weekText = (start: string): RawPeriodText => {
    const w = weekRows.get(start);
    return { intention: w?.intention ?? null, reflection: w?.reflection ?? null, projects: projectsFor('WEEK', start) };
  };

  const dayNotes: Record<string, string> = {};
  for (const w of weeks) for (const n of w.dayNotes) dayNotes[fromDbDate(n.date)] = n.text;

  const prevPayload = previous?.status === 'READY' ? guideReportSchema.safeParse(previous.payload) : null;

  const raw: RawGuideData = {
    kind: period.kind,
    locale: dbToAppLocale(user.locale),
    from: period.from,
    to: period.to,
    period: isWeek
      ? weekText(period.from)
      : { intention: month?.intention ?? null, reflection: month?.reflection ?? null, projects: projectsFor('MONTH', period.from) },
    ...(isWeek ? {} : { weeks: weekStarts.map((start) => ({ start, ...weekText(start) })) }),
    entries: list,
    dayNotes,
    // O período já acabou: conta-se até ao último dia. Peso nunca entra (weeks: []).
    stats: computePeriodStats({ from: period.from, to: period.to, today: period.to, entries: list, wellbeing }),
    glowEarned: xp._sum.points ?? 0,
    lessons,
    moonEvents: getMoonEvents(period.from, period.to, tz),
    ...(prevPayload?.success ? { previousFocuses: prevPayload.data.focuses.map((f) => f.title) } : {}),
    // Só números do período anterior (nenhum texto), para a comparação e as metas do seguinte.
    previous: prevNumbers,
  };
  const available = await loadJourney(userId).then((j) => j.sections).catch(() => undefined);
  return { raw, hasWellbeingConsent: wellbeing, available };
}
