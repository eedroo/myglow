import { describe, expect, it } from 'vitest';
import { effectiveMonthDay, flexibleOccurrence, isFlexible, isValidOccurrence, occursOn, weekdayOf } from './recurrence';
import type { RotinaRule } from './types';

const rule = (r: Partial<RotinaRule>): RotinaRule => ({
  frequency: 'DAILY',
  interval: 1,
  weekdays: [],
  monthDay: null,
  startDate: '2026-12-01', // terça
  ...r,
});

describe('rotina: repetição', () => {
  it('dia da semana começa ao domingo', () => {
    expect(weekdayOf('2026-11-29')).toBe(0);
    expect(weekdayOf('2026-12-05')).toBe(6);
  });

  it('diária, e a cada N dias a partir da âncora', () => {
    expect(occursOn(rule({}), '2026-11-30')).toBe(false); // antes de começar
    expect(occursOn(rule({}), '2026-12-01')).toBe(true);
    expect(occursOn(rule({}), '2027-03-14')).toBe(true);
    const every3 = rule({ interval: 3 });
    expect(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((d) => occursOn(every3, d))).toEqual([true, false, false, true]);
  });

  it('semanal com dias marcados, e quinzenal pela semana da âncora', () => {
    const monWed = rule({ frequency: 'WEEKLY', weekdays: [1, 3] });
    expect(occursOn(monWed, '2026-12-02')).toBe(true); // quarta
    expect(occursOn(monWed, '2026-11-30')).toBe(false); // segunda antes da âncora
    expect(occursOn(monWed, '2026-12-07')).toBe(true);
    const biweekly = rule({ frequency: 'WEEKLY', weekdays: [6], interval: 2 });
    expect(occursOn(biweekly, '2026-12-05')).toBe(true);
    expect(occursOn(biweekly, '2026-12-12')).toBe(false);
    expect(occursOn(biweekly, '2026-12-19')).toBe(true);
  });

  it('mensal no dia marcado, com o último dia nos meses curtos', () => {
    const day31 = rule({ frequency: 'MONTHLY', monthDay: 31 });
    expect(effectiveMonthDay(31, '2027-02-10')).toBe(28);
    expect(occursOn(day31, '2027-02-28')).toBe(true);
    expect(occursOn(day31, '2026-12-31')).toBe(true);
    expect(occursOn(day31, '2027-04-30')).toBe(true);
    const quarterly = rule({ frequency: 'MONTHLY', monthDay: 15, interval: 3 });
    expect(occursOn(quarterly, '2026-12-15')).toBe(true);
    expect(occursOn(quarterly, '2027-01-15')).toBe(false);
    expect(occursOn(quarterly, '2027-03-15')).toBe(true);
  });

  it('flexíveis: uma por semana (domingo) ou por mês (dia 1), a contar a semana/mês da âncora', () => {
    const weekly = rule({ frequency: 'WEEKLY' });
    expect(isFlexible(weekly)).toBe(true);
    expect(occursOn(weekly, '2026-12-02')).toBe(false);
    expect(flexibleOccurrence(weekly, '2026-12-03')).toBe('2026-11-29');
    expect(flexibleOccurrence(weekly, '2026-11-20')).toBeNull();
    const biweekly = rule({ frequency: 'WEEKLY', interval: 2 });
    expect(flexibleOccurrence(biweekly, '2026-12-08')).toBeNull();
    expect(flexibleOccurrence(biweekly, '2026-12-15')).toBe('2026-12-13');
    const monthly = rule({ frequency: 'MONTHLY' });
    expect(flexibleOccurrence(monthly, '2026-12-20')).toBe('2026-12-01');
    expect(flexibleOccurrence(monthly, '2027-01-02')).toBe('2027-01-01');
  });

  it('valida ocorrências ao gravar um check', () => {
    expect(isValidOccurrence(rule({ frequency: 'WEEKLY' }), '2026-11-29')).toBe(true);
    expect(isValidOccurrence(rule({ frequency: 'WEEKLY' }), '2026-12-01')).toBe(false);
    expect(isValidOccurrence(rule({ frequency: 'MONTHLY', monthDay: 10 }), '2026-12-10')).toBe(true);
    expect(isValidOccurrence(rule({ frequency: 'MONTHLY', monthDay: 10 }), '2026-12-11')).toBe(false);
  });
});
