import { addDays, compareDates, type DateISO } from '@/lib/dates';
import { monthRange, weekDays, weekStartOf } from '@/lib/weeks';
import { daysInRange, flexibleOccurrence, isFlexible, monthStartOf, occursOn } from './recurrence';
import {
  ROTINA_DAY_PARTS,
  type RotinaCount,
  type RotinaDayPart,
  type RotinaItem,
  type RotinaListDef,
  type RotinaTaskDef,
} from './types';

/**
 * Vistas da Rotina a partir das tarefas e dos checks (funções puras).
 * Dia → partes do dia (manhã, tarde, noite, a qualquer hora) + o que é da semana e do mês + o que ficou para trás.
 * Semana → os 7 dias + as flexíveis da semana. Mês → calendário com progresso + datas e flexíveis do mês.
 */

/** Checks como conjunto `taskId|occurrence`. */
export type RotinaChecks = ReadonlySet<string>;
export const checkKey = (taskId: string, occurrence: DateISO) => `${taskId}|${occurrence}`;

/** Ocorrências fixas que ficam "para trás" até este número de dias (as diárias nunca ficam: recomeçam amanhã). */
export const ROTINA_OVERDUE_DAYS = 6;

export interface RotinaContext {
  tasks: RotinaTaskDef[];
  lists: RotinaListDef[];
  checks: RotinaChecks;
  /** Passos feitos: `stepId|occurrence`. */
  stepChecks?: RotinaChecks;
  /** Dia escolhido das flexíveis: `taskId|occurrence` → dia. */
  plans?: ReadonlyMap<string, DateISO>;
}

function itemOf(ctx: RotinaContext, task: RotinaTaskDef, occurrence: DateISO, list: RotinaListDef): RotinaItem {
  return {
    taskId: task.id,
    occurrence,
    title: task.title,
    notes: task.notes,
    listId: list.id,
    listName: list.name,
    color: list.color,
    icon: list.icon,
    dayPart: task.dayPart,
    minutes: task.minutes,
    frequency: task.frequency,
    interval: task.interval,
    weekdays: task.weekdays,
    monthDay: task.monthDay,
    done: ctx.checks.has(checkKey(task.id, occurrence)),
    steps: task.steps.map((st) => ({ ...st, done: ctx.stepChecks?.has(checkKey(st.id, occurrence)) ?? false })),
    flexible: isFlexible(task),
    planned: isFlexible(task) ? (ctx.plans?.get(checkKey(task.id, occurrence)) ?? null) : null,
  };
}

/** Tarefas activas com a sua lista, na ordem das listas e depois das tarefas. */
export function activeTasks(ctx: RotinaContext): { task: RotinaTaskDef; list: RotinaListDef }[] {
  const lists = new Map(ctx.lists.map((l, i) => [l.id, { l, i }]));
  return ctx.tasks
    .filter((t) => !t.paused && lists.has(t.listId))
    .map((task, i) => ({ task, list: lists.get(task.listId)!.l, li: lists.get(task.listId)!.i, i }))
    .sort((a, b) => a.li - b.li || a.i - b.i)
    .map(({ task, list }) => ({ task, list }));
}

/** Por fazer primeiro (na ordem), feitas no fim — como no app Lembretes. */
function doneLast(items: RotinaItem[]): RotinaItem[] {
  return [...items.filter((i) => !i.done), ...items.filter((i) => i.done)];
}

export function countOf(items: RotinaItem[]): RotinaCount {
  return { done: items.filter((i) => i.done).length, total: items.length };
}

/** Ocorrências fixas de um dia. */
export function fixedItemsOn(ctx: RotinaContext, date: DateISO): RotinaItem[] {
  return activeTasks(ctx)
    .filter(({ task }) => occursOn(task, date))
    .map(({ task, list }) => itemOf(ctx, task, date, list));
}

/** Flexíveis da semana (`WEEKLY`) ou do mês (`MONTHLY`) que contém `date`. */
export function flexibleItems(ctx: RotinaContext, date: DateISO, frequency: 'WEEKLY' | 'MONTHLY'): RotinaItem[] {
  const out: RotinaItem[] = [];
  for (const { task, list } of activeTasks(ctx)) {
    if (task.frequency !== frequency || !isFlexible(task)) continue;
    const occ = flexibleOccurrence(task, date);
    if (occ) out.push(itemOf(ctx, task, occ, list));
  }
  return out;
}

export interface RotinaDayView {
  date: DateISO;
  parts: { part: RotinaDayPart; items: RotinaItem[] }[];
  week: RotinaItem[];
  month: RotinaItem[];
  overdue: RotinaItem[];
  /** Progresso do dia: as fixas do dia e as flexíveis agendadas para ele. */
  count: RotinaCount;
}

/** Flexíveis (da semana e do mês que contêm `date`) agendadas para `date`. */
export function plannedItemsOn(ctx: RotinaContext, date: DateISO): RotinaItem[] {
  return [...flexibleItems(ctx, date, 'WEEKLY'), ...flexibleItems(ctx, date, 'MONTHLY')].filter((i) => i.planned === date);
}

/** Fixas do dia + flexíveis agendadas para ele. */
export function itemsOnDay(ctx: RotinaContext, date: DateISO): RotinaItem[] {
  return [...fixedItemsOn(ctx, date), ...plannedItemsOn(ctx, date)];
}

/** Vista do dia. `today` decide se mostra o que ficou para trás (só no próprio dia de hoje). */
export function dayView(ctx: RotinaContext, date: DateISO, today: DateISO): RotinaDayView {
  const onDay = itemsOnDay(ctx, date);
  const parts = ROTINA_DAY_PARTS.map((part) => ({ part, items: doneLast(onDay.filter((i) => i.dayPart === part)) })).filter(
    (p) => p.items.length > 0,
  );
  const overdue: RotinaItem[] = [];
  if (date === today) {
    for (let n = ROTINA_OVERDUE_DAYS; n >= 1; n--) {
      const d = addDays(date, -n);
      for (const item of fixedItemsOn(ctx, d)) if (!item.done && item.frequency !== 'DAILY') overdue.push(item);
    }
  }
  return {
    date,
    parts,
    week: doneLast(flexibleItems(ctx, date, 'WEEKLY').filter((i) => i.planned !== date)),
    month: doneLast(flexibleItems(ctx, date, 'MONTHLY').filter((i) => i.planned !== date)),
    overdue,
    count: countOf(onDay),
  };
}

export interface RotinaWeekView {
  start: DateISO;
  days: { date: DateISO; items: RotinaItem[]; count: RotinaCount }[];
  flexible: RotinaItem[];
  /** Tudo o que a semana pede: fixas dos 7 dias + flexíveis. */
  count: RotinaCount;
}

export function weekView(ctx: RotinaContext, start: DateISO): RotinaWeekView {
  const days = weekDays(weekStartOf(start)).map((date) => {
    const items = itemsOnDay(ctx, date);
    return { date, items: doneLast(items), count: countOf(items) };
  });
  // As agendadas aparecem no seu dia; aqui ficam só as da semana ainda sem dia.
  const flexible = doneLast(flexibleItems(ctx, start, 'WEEKLY').filter((i) => i.planned === null));
  const all = [...days.flatMap((d) => d.items), ...flexible];
  return { start: weekStartOf(start), days, flexible, count: countOf(all) };
}

export interface RotinaMonthView {
  year: number;
  month: number;
  /** Progresso das fixas por dia. */
  days: Record<DateISO, RotinaCount>;
  /** Mensais com dia marcado (em ordem de data). */
  dated: RotinaItem[];
  flexible: RotinaItem[];
  /** Semanais flexíveis por semana (domingos do mês e da semana que o abre). */
  weeks: { start: DateISO; count: RotinaCount }[];
  count: RotinaCount;
}

export function monthView(ctx: RotinaContext, year: number, month: number): RotinaMonthView {
  const { from, to } = monthRange(year, month);
  const days: Record<DateISO, RotinaCount> = {};
  const dated: RotinaItem[] = [];
  const all: RotinaItem[] = [];
  for (const date of daysInRange(from, to)) {
    const items = fixedItemsOn(ctx, date);
    days[date] = countOf(items);
    all.push(...items);
    dated.push(...items.filter((i) => i.frequency === 'MONTHLY'));
  }
  const flexible = doneLast(flexibleItems(ctx, from, 'MONTHLY'));
  const weeks: RotinaMonthView['weeks'] = [];
  for (let s = weekStartOf(from); compareDates(s, to) <= 0; s = addDays(s, 7)) {
    const items = flexibleItems(ctx, s, 'WEEKLY');
    if (items.length > 0) weeks.push({ start: s, count: countOf(items) });
  }
  return { year, month, days, dated, flexible, weeks, count: countOf([...all, ...flexible]) };
}

/**
 * Quanto ainda falta (para os cartões do topo): ocorrências fixas por fazer de `from` em diante e flexíveis por fazer.
 * Dias que já passaram não contam — o que ficou para trás aparece no dia de hoje, não aqui.
 */
export function weekRemaining(v: RotinaWeekView, from: DateISO): number {
  // Fixas de dias passados ficaram para trás; uma flexível agendada para um dia que passou ainda se pode fazer.
  const days = v.days.reduce(
    (n, d) => n + d.items.filter((i) => !i.done && (i.flexible || compareDates(d.date, from) >= 0)).length,
    0,
  );
  return days + v.flexible.filter((i) => !i.done).length;
}

export function monthRemaining(v: RotinaMonthView, from: DateISO): number {
  const fixed = Object.entries(v.days)
    .filter(([date]) => compareDates(date, from) >= 0)
    .reduce((n, [, c]) => n + c.total - c.done, 0);
  return fixed + v.flexible.filter((i) => !i.done).length;
}

/** Intervalo de checks a carregar para uma vista que vai de `from` a `to` (inclui o que fica para trás e os períodos). */
export function checksRange(from: DateISO, to: DateISO): { from: DateISO; to: DateISO } {
  const start = [addDays(from, -ROTINA_OVERDUE_DAYS), weekStartOf(from), monthStartOf(from)].sort()[0] ?? from;
  return { from: start, to };
}
