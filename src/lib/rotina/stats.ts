import { addDays, compareDates, type DateISO } from '@/lib/dates';
import { weekStartOf } from '@/lib/weeks';
import { activeTasks, checkKey, type RotinaContext } from './plan';
import { daysInRange, flexibleOccurrence, isFlexible, monthStartOf, occursOn } from './recurrence';
import type { RotinaCount, RotinaTaskDef } from './types';

/**
 * Constância (funções puras): das ocorrências cujo prazo já acabou na janela, quantas foram feitas.
 * - Fixas: dias da janela antes de hoje; hoje só conta se já está feito (ainda há tempo).
 * - Flexíveis: semanas/meses que começam na janela ou a abrem; o período em curso só conta se já está feito.
 * Nunca penaliza o que ainda se pode fazer.
 */
export const ROTINA_STATS_DAYS = 28;

export interface RotinaConsistency {
  byTask: Map<string, RotinaCount>;
  byList: Map<string, RotinaCount>;
  total: RotinaCount;
}

/** Primeiro dia que a vista de constância precisa de checks (início da semana/mês que abre a janela). */
export function statsFrom(today: DateISO, days = ROTINA_STATS_DAYS): DateISO {
  const first = addDays(today, -(days - 1));
  return [weekStartOf(first), monthStartOf(first)].sort()[0] ?? first;
}

function periodEnd(task: RotinaTaskDef, occurrence: DateISO): DateISO {
  if (task.frequency === 'WEEKLY') return addDays(occurrence, 6);
  const next = monthStartOf(addDays(occurrence, 31));
  return addDays(next, -1);
}

function taskCount(ctx: RotinaContext, task: RotinaTaskDef, first: DateISO, today: DateISO): RotinaCount {
  let done = 0;
  let total = 0;
  const add = (occ: DateISO, open: boolean) => {
    const d = ctx.checks.has(checkKey(task.id, occ));
    if (open && !d) return;
    total += 1;
    if (d) done += 1;
  };
  if (!isFlexible(task)) {
    for (const date of daysInRange(first, today)) if (occursOn(task, date)) add(date, date === today);
    return { done, total };
  }
  const seen = new Set<DateISO>();
  for (const date of daysInRange(first, today)) {
    const occ = flexibleOccurrence(task, date);
    if (!occ || seen.has(occ)) continue;
    seen.add(occ);
    add(occ, compareDates(periodEnd(task, occ), today) >= 0);
  }
  return { done, total };
}

export function consistency(ctx: RotinaContext, today: DateISO, days = ROTINA_STATS_DAYS): RotinaConsistency {
  const first = addDays(today, -(days - 1));
  const byTask = new Map<string, RotinaCount>();
  const byList = new Map<string, RotinaCount>();
  const total: RotinaCount = { done: 0, total: 0 };
  for (const { task } of activeTasks(ctx)) {
    const c = taskCount(ctx, task, first, today);
    byTask.set(task.id, c);
    const l = byList.get(task.listId) ?? { done: 0, total: 0 };
    byList.set(task.listId, { done: l.done + c.done, total: l.total + c.total });
    total.done += c.done;
    total.total += c.total;
  }
  return { byTask, byList, total };
}

/** Percentagem inteira (ou `null` sem histórico). */
export function rate(c: RotinaCount | undefined): number | null {
  return c && c.total > 0 ? Math.round((c.done / c.total) * 100) : null;
}
