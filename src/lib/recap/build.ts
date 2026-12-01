import type { AppLocale } from '@/i18n/locales';
import type { SectionKey } from '@/lib/guided/sections';
import type { MoonEvent } from '@/lib/astro/moonCalendar';
import type { RetrogradePeriod, SkyEvent } from '@/lib/astro/skyEvents';
import { addDays, compareDates, type DateISO } from '@/lib/dates';
import { addMonths, monthKey, parseMonthKey } from '@/lib/weeks';
import type { DayLevel } from '@/lib/daily/progress';
import type { MagicIconName } from '@/lib/icons';
import type { HabitCount, PeriodStats } from '@/lib/stats/period';
import { levelFor } from '@/lib/xp/levels';
import { isWindowOpen, xpWindow } from '@/lib/xp/rules';
import type { RecapKindKey, RecapPeriod } from './period';

/**
 * Retrospectiva (F13): constrói os slides a partir de números que a app já calcula. Sem IA.
 * Tom: celebrar, nunca culpar. Slide sem dados é omitido; comparações só quando sobem.
 */
/** F14: cadeado (sem acesso), activar (sem consentimento), a preparar ou pronta. */
export type GuideAccess = 'locked' | 'consent' | 'pending' | 'ready';

/** Curso concluído no período: título e ícone do emblema já resolvidos (o conteúdo do Grimório não vive em `messages`). */
export interface RecapCourse {
  slug: string;
  title: string;
  icon: MagicIconName;
}

export interface RecapInput {
  period: RecapPeriod;
  today: DateISO;
  now: Date;
  tz: string;
  locale: AppLocale;
  hasWellbeingConsent: boolean;
  guideAccess: GuideAccess;
  periodTitle: string; // título da semana ou nome do mês já formatado
  intention: string | null; // intenção da semana ou do mês
  reflectionEmpty: boolean; // reflexão do período por escrever
  stats: PeriodStats;
  prevStats: PeriodStats | null;
  dayLevels: { date: DateISO; level: DayLevel }[];
  dayIntentions: Record<DateISO, string>; // só para o destaque
  glow: { earned: number; prevEarned: number | null; totalBefore: number; totalAfter: number };
  grimoire: { lessons: number; coursesCompleted: RecapCourse[]; /** Lições do período anterior. */ prevLessons?: number | null };
  moonEvents: MoonEvent[];
  skyEvents: SkyEvent[]; // MONTH apenas
  retrogrades: RetrogradePeriod[]; // MONTH apenas
  /** F19: secções desbloqueadas na jornada; os slides de secções bloqueadas não aparecem. Sem isto, tudo. */
  available?: Set<SectionKey>;
  /** O período seguinte já está planeado (mesmo critério do Glow): o fecho abre-o em vez de o planear. */
  nextPlanned?: boolean;
}

export type RecapSlide =
  | { type: 'cover'; kind: RecapKindKey; title: string; from: DateISO; to: DateISO; intention: string | null }
  | {
      type: 'days';
      levels: { date: DateISO; level: DayLevel }[];
      daysTouched: number;
      daysComplete: number;
      daysElapsed: number;
      bestStreak: number;
      moreThanPrev: number | null;
      /** O mesmo do período anterior, para comparar (null sem período anterior). */
      prev: { daysTouched: number; daysComplete: number; bestStreak: number } | null;
    }
  | { type: 'glow'; earned: number; moreThanPrev: number | null; prevEarned: number | null; levelBefore: number; levelAfter: number; progress: number }
  | {
      type: 'rituals';
      morningRitual: HabitCount;
      nightRitual: HabitCount;
      morningBanish: HabitCount;
      nightBanish: HabitCount;
      prev: { morningRitual: number; nightRitual: number; banish: number } | null;
    }
  | { type: 'body'; stretch: HabitCount; workout: HabitCount; water: HabitCount; prev: { stretch: number; workout: number; water: number } | null }
  | {
      type: 'rest';
      avgWakeMood: number | null;
      avgMood: number | null;
      sleepGoal: HabitCount;
      prev: { avgWakeMood: number | null; avgMood: number | null; sleepGoal: number } | null;
    }
  | { type: 'grimoire'; lessons: number; coursesCompleted: RecapCourse[]; prevLessons: number | null }
  | { type: 'sky'; moonEvents: MoonEvent[]; skyEvents: SkyEvent[]; retrogrades: RetrogradePeriod[] }
  | { type: 'highlight'; date: DateISO; intention: string | null }
  | {
      type: 'closing';
      kind: RecapKindKey;
      /** Chave do período (domingo ou YYYY-MM), para gravar a reflexão no próprio slide. */
      periodKey: string;
      guide: GuideAccess;
      /** Reflexão por escrever e janela do Glow aberta: a caixa da reflexão aparece no fecho. */
      reflectionCta: boolean;
      /** Período seguinte: abrir (já planeado) ou planear no passo a passo. */
      nextHref: string;
      planHref: string;
      nextPlanned: boolean;
    };

export type RecapSlideType = RecapSlide['type'];

/** Eventos do céu que entram na mensal (as fases da lua vêm de `moonEvents`). */
const MONTH_SKY_TYPES: ReadonlySet<SkyEvent['type']> = new Set(['LUNAR_ECLIPSE', 'SOLAR_ECLIPSE', 'SUN_INGRESS', 'SABBAT']);

/** Diferença só quando sobe; quando desce ou fica igual, não se diz nada. */
export function moreThan(current: number, prev: number | null | undefined): number | null {
  if (prev === null || prev === undefined) return null;
  const diff = current - prev;
  return diff > 0 ? diff : null;
}

/** Melhor dia: o `complete` mais recente; sem nenhum, o `partial` mais recente. */
export function pickHighlight(levels: { date: DateISO; level: DayLevel }[]): DateISO | null {
  const latest = (level: DayLevel) =>
    levels
      .filter((d) => d.level === level)
      .map((d) => d.date)
      .sort(compareDates)
      .pop() ?? null;
  return latest('complete') ?? latest('partial');
}

/** Período a seguir ao da retrospectiva: o domingo seguinte ou o mês seguinte (YYYY-MM). */
export function nextPeriodKey(period: RecapPeriod): string {
  if (period.kind === 'WEEK') return addDays(period.from, 7);
  const { year, month } = parseMonthKey(period.key);
  const n = addMonths(year, month, 1);
  return monthKey(n.year, n.month);
}

export function buildRecap(i: RecapInput): RecapSlide[] {
  const { period, stats } = i;
  const slides: RecapSlide[] = [];
  const wellbeing = i.hasWellbeingConsent;

  slides.push({ type: 'cover', kind: period.kind, title: i.periodTitle, from: period.from, to: period.to, intention: i.intention });

  slides.push({
    type: 'days',
    levels: i.dayLevels,
    daysTouched: stats.daysTouched,
    daysComplete: stats.daysComplete,
    daysElapsed: stats.daysElapsed,
    bestStreak: stats.bestStreak,
    moreThanPrev: moreThan(stats.daysTouched, i.prevStats?.daysTouched),
    prev: i.prevStats ? { daysTouched: i.prevStats.daysTouched, daysComplete: i.prevStats.daysComplete, bestStreak: i.prevStats.bestStreak } : null,
  });

  if (i.glow.earned > 0) {
    const after = levelFor(i.glow.totalAfter);
    slides.push({
      type: 'glow',
      earned: i.glow.earned,
      moreThanPrev: moreThan(i.glow.earned, i.glow.prevEarned),
      prevEarned: i.glow.prevEarned,
      levelBefore: levelFor(i.glow.totalBefore).level,
      levelAfter: after.level,
      progress: after.progress,
    });
  }

  const h = stats.habits;
  const ph = i.prevStats?.habits;
  const has = (k: SectionKey) => !i.available || i.available.has(k);
  const ritualsOpen = has('morningBanish') || has('nightBanish') || has('morningRitual') || has('nightRitual');
  if (ritualsOpen && [h.morningRitual, h.nightRitual, h.morningBanish, h.nightBanish].some((x) => x.done > 0)) {
    slides.push({
      type: 'rituals',
      morningRitual: h.morningRitual,
      nightRitual: h.nightRitual,
      morningBanish: h.morningBanish,
      nightBanish: h.nightBanish,
      prev: ph ? { morningRitual: ph.morningRitual.done, nightRitual: ph.nightRitual.done, banish: ph.morningBanish.done + ph.nightBanish.done } : null,
    });
  }

  // O peso já não se regista no MYGLOW: o slide do corpo são só os 3 checks.
  if (has('body') && [h.stretch, h.workout, h.water].some((x) => x.done > 0)) {
    slides.push({
      type: 'body',
      stretch: h.stretch,
      workout: h.workout,
      water: h.water,
      prev: ph ? { stretch: ph.stretch.done, workout: ph.workout.done, water: ph.water.done } : null,
    });
  }

  if (wellbeing && (stats.avgWakeMood !== null || stats.avgMood !== null || h.sleepGoal.done > 0)) {
    const p = i.prevStats;
    slides.push({
      type: 'rest',
      avgWakeMood: stats.avgWakeMood,
      avgMood: stats.avgMood,
      sleepGoal: h.sleepGoal,
      prev: p ? { avgWakeMood: p.avgWakeMood, avgMood: p.avgMood, sleepGoal: p.habits.sleepGoal.done } : null,
    });
  }

  if (i.grimoire.lessons > 0 || i.grimoire.coursesCompleted.length > 0) {
    slides.push({ type: 'grimoire', lessons: i.grimoire.lessons, coursesCompleted: i.grimoire.coursesCompleted, prevLessons: i.grimoire.prevLessons ?? null });
  }

  const isMonth = period.kind === 'MONTH';
  const skyEvents = isMonth ? i.skyEvents.filter((e) => MONTH_SKY_TYPES.has(e.type)) : [];
  const retrogrades = isMonth
    ? i.retrogrades.filter((r) => compareDates(r.start, period.to) <= 0 && (r.end === null || compareDates(r.end, period.from) >= 0))
    : [];
  if (i.moonEvents.length + skyEvents.length + retrogrades.length > 0) {
    slides.push({ type: 'sky', moonEvents: i.moonEvents, skyEvents, retrogrades });
  }

  const best = pickHighlight(i.dayLevels);
  if (best) slides.push({ type: 'highlight', date: best, intention: i.dayIntentions[best] ?? null });

  const reflectionSource = isMonth ? 'MONTH_REFLECTION' : 'WEEK_REFLECTION';
  const next = nextPeriodKey(period);
  slides.push({
    type: 'closing',
    kind: period.kind,
    periodKey: period.key,
    guide: i.guideAccess,
    reflectionCta: i.reflectionEmpty && isWindowOpen(xpWindow(reflectionSource, period.from, i.tz), i.now),
    nextHref: isMonth ? `/month/${next}` : `/week/${next}`,
    planHref: isMonth ? `/guided/month/${next}/plan` : `/guided/week/${next}/plan`,
    nextPlanned: !!i.nextPlanned,
  });

  return slides;
}
