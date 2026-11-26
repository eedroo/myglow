import 'server-only';
import { db } from '@/lib/db';
import { addDays, compareDates, fromDbDate, toDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { weekDays, weekKey } from '@/lib/weeks';
import { computeDayProgress, PROGRESS_SELECT } from '@/lib/daily/progress';
import { hasWellbeingConsent } from '@/lib/account/consent';
import { getMoonCalendar, getMoonEvents } from '@/lib/astro/moonCalendar';
import { PROJECT_AREAS, type WeekData, type WeekPageData } from '@/types/week';
import type { ProjectArea } from '@prisma/client';
import { getEntitlements } from '@/lib/entitlements/server';
import { getJourney } from '@/lib/journey/server';
import { HIDDEN_SECTIONS } from '@/lib/guided/sections';

/** Tudo o que a página da semana precisa. Não cria registos. */
export async function getWeekPageData(userId: string, start: DateISO, tz: string): Promise<WeekPageData> {
  const days = weekDays(start);
  const end = days[6]!;
  const today = todayInTz(tz);

  const [week, projects, entries, wellbeing, journey] = await Promise.all([
    db.week.findUnique({
      where: { userId_startDate: { userId, startDate: toDbDate(start) } },
      include: { dayNotes: true },
    }),
    db.projectIntention.findMany({ where: { userId, period: 'WEEK', periodStart: toDbDate(start) } }),
    db.dailyEntry.findMany({
      where: { userId, date: { gte: toDbDate(start), lte: toDbDate(end) } },
      select: { date: true, ...PROGRESS_SELECT },
    }),
    hasWellbeingConsent(userId),
    getJourney(userId),
  ]);

  const notes = new Map(week?.dayNotes.map((n) => [fromDbDate(n.date), n.text]) ?? []);
  const projectText = new Map(projects.map((p) => [p.area, p.text]));
  const entryByDate = new Map(entries.map((e) => [fromDbDate(e.date), e]));
  const moon = getMoonCalendar(start, end, tz);

  const data: WeekData = {
    ...weekKey(start),
    title: week?.title ?? '',
    intention: week?.intention ?? '',
    weightGrams: week?.weightGrams ?? null,
    reflection: week?.reflection ?? '',
    dayNotes: Object.fromEntries(days.map((d) => [d, notes.get(d) ?? ''])),
    projects: Object.fromEntries(PROJECT_AREAS.map((a) => [a, projectText.get(a) ?? ''])) as Record<ProjectArea, string>,
    updatedAt: week?.updatedAt.toISOString() ?? null,
  };

  return {
    week: data,
    days: days.map((date) => ({
      date,
      progress: computeDayProgress(date, entryByDate.get(date) ?? null, { wellbeing, available: journey.sections }),
      moon: moon[date]!,
      isToday: date === today,
      isFuture: compareDates(date, today) > 0,
    })),
    moonEvents: getMoonEvents(start, end, tz),
    wellbeing,
    today,
    showProjects: journey.sections.has('weekProjects') && !HIDDEN_SECTIONS.includes('weekProjects'),
  };
}
