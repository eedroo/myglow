import { DateTime } from 'luxon';
import { addDays, compareDates, type DateISO } from '@/lib/dates';
import { monthOf, monthRange, weekStartOf, weeksBetween } from '@/lib/weeks';
import type { RotinaRule } from './types';

/**
 * Repetição das tarefas da Rotina (funções puras, datas `YYYY-MM-DD`).
 * - Fixas: diárias, semanais com dias marcados, mensais com dia do mês → uma ocorrência por dia.
 * - Flexíveis: semanais sem dias (uma por semana, chave = domingo) e mensais sem dia (uma por mês, chave = dia 1).
 * Nada acontece antes de `startDate` (a semana/mês da âncora conta inteiro nas flexíveis).
 */

const dt = (d: DateISO) => DateTime.fromISO(d, { zone: 'utc' });

/** 0 = domingo … 6 = sábado. */
export function weekdayOf(date: DateISO): number {
  return dt(date).weekday % 7;
}

export function daysBetween(a: DateISO, b: DateISO): number {
  return Math.round(dt(b).diff(dt(a), 'days').days);
}

function monthsBetween(a: DateISO, b: DateISO): number {
  const ma = monthOf(a);
  const mb = monthOf(b);
  return (mb.year - ma.year) * 12 + (mb.month - ma.month);
}

export function monthStartOf(date: DateISO): DateISO {
  return `${date.slice(0, 7)}-01`;
}

/** Dia do mês efectivo: 31 num mês de 30 dias é o dia 30. */
export function effectiveMonthDay(monthDay: number, date: DateISO): number {
  const { year, month } = monthOf(date);
  const last = Number(monthRange(year, month).to.slice(8));
  return Math.min(monthDay, last);
}

export function isFlexible(rule: Pick<RotinaRule, 'frequency' | 'weekdays' | 'monthDay'>): boolean {
  return (rule.frequency === 'WEEKLY' && rule.weekdays.length === 0) || (rule.frequency === 'MONTHLY' && rule.monthDay === null);
}

/** Tarefa fixa: acontece neste dia? */
export function occursOn(rule: RotinaRule, date: DateISO): boolean {
  if (isFlexible(rule) || compareDates(date, rule.startDate) < 0) return false;
  const interval = Math.max(1, rule.interval);
  switch (rule.frequency) {
    case 'DAILY':
      return daysBetween(rule.startDate, date) % interval === 0;
    case 'WEEKLY':
      return rule.weekdays.includes(weekdayOf(date)) && weeksBetween(weekStartOf(rule.startDate), weekStartOf(date)) % interval === 0;
    case 'MONTHLY':
      return (
        rule.monthDay !== null &&
        Number(date.slice(8)) === effectiveMonthDay(rule.monthDay, date) &&
        monthsBetween(rule.startDate, date) % interval === 0
      );
  }
}

/** Tarefa flexível: chave da ocorrência do período que contém `date` (domingo ou dia 1), ou `null` se não há. */
export function flexibleOccurrence(rule: RotinaRule, date: DateISO): DateISO | null {
  if (!isFlexible(rule)) return null;
  const interval = Math.max(1, rule.interval);
  if (rule.frequency === 'WEEKLY') {
    const start = weekStartOf(date);
    const n = weeksBetween(weekStartOf(rule.startDate), start);
    return n >= 0 && n % interval === 0 ? start : null;
  }
  const first = monthStartOf(date);
  const n = monthsBetween(rule.startDate, first);
  return n >= 0 && n % interval === 0 ? first : null;
}

/** A ocorrência existe? (usado ao gravar um check: fixas pelo dia, flexíveis pela chave do período). */
export function isValidOccurrence(rule: RotinaRule, occurrence: DateISO): boolean {
  if (isFlexible(rule)) return flexibleOccurrence(rule, occurrence) === occurrence;
  return occursOn(rule, occurrence);
}

/** Dias de `from` a `to` (inclusive). */
export function daysInRange(from: DateISO, to: DateISO): DateISO[] {
  const out: DateISO[] = [];
  for (let d = from; compareDates(d, to) <= 0; d = addDays(d, 1)) out.push(d);
  return out;
}
