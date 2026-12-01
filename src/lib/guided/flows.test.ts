import { describe, expect, it } from 'vitest';
import { buildFlow, firstIncompleteStep, flowFromRoute, isStepDone, routeSegment } from './flows';
import { NEW_JOURNEY, unlockedSections } from '@/lib/journey/state';

const all = { hasWellbeingConsent: true };

describe('buildFlow', () => {
  it('manhã com tudo disponível', () => {
    expect(buildFlow('DAY_MORNING', all).map((s) => s.id)).toEqual(['intro', 'reading', 'intention', 'morningBanish', 'morningRitual', 'sleep', 'wakeMood', 'closing']);
  });
  it('sem perguntas de peso (nem na manhã, nem no plano da semana)', () => {
    for (const f of ['DAY_MORNING', 'WEEK_PLAN'] as const) expect(buildFlow(f, all).some((s) => /weight/i.test(s.id))).toBe(false);
  });
  it('sem consentimento: sem sono nem como acordei', () => {
    const ids = buildFlow('DAY_MORNING', { hasWellbeingConsent: false }).map((s) => s.id);
    expect(ids).not.toContain('sleep');
    expect(ids).not.toContain('wakeMood');
    expect(buildFlow('DAY_NIGHT', { hasWellbeingConsent: false }).map((s) => s.id)).not.toContain('mood');
  });
  it('leitura do dia à noite: o fecho começa por ela só quando ficou para a noite', () => {
    expect(buildFlow('DAY_NIGHT', all)[1]!.id).toBe('nightBanish');
    expect(buildFlow('DAY_NIGHT', { ...all, readingAtNight: true })[1]!.id).toBe('nightReading');
  });
  it('semana: brainstorm da semana e depois os 7 dias (opcionais); as áreas da semana ficam escondidas', () => {
    const flow = buildFlow('WEEK_PLAN', all);
    const days = flow.filter((s) => s.section === 'weekDays');
    expect(days.map((s) => s.field)).toEqual(['day.0', 'day.1', 'day.2', 'day.3', 'day.4', 'day.5', 'day.6']);
    expect(days.every((s) => s.optional && s.kind === 'text')).toBe(true);
    expect(flow.findIndex((s) => s.id === 'weekIntention')).toBeLessThan(flow.findIndex((s) => s.id === 'weekDay-0'));
    expect(flow.filter((s) => s.section === 'weekProjects')).toHaveLength(0);
    // Com a jornada: os dias vão com a intenção da semana.
    expect(buildFlow('WEEK_PLAN', { ...all, unlocked: new Set(['weekIntention']) }).filter((s) => s.section === 'weekDays')).toHaveLength(7);
    expect(buildFlow('WEEK_PLAN', { ...all, unlocked: new Set(['intention']) }).filter((s) => s.section === 'weekDays')).toHaveLength(0);
  });
  it('planear começa pela leitura do período; o ano segue com a palavra', () => {
    for (const f of ['WEEK_PLAN', 'MONTH_PLAN', 'YEAR_PLAN'] as const) expect(buildFlow(f, all)[1]!.id).toBe('periodReading');
    expect(buildFlow('YEAR_PLAN', all)[2]!.kind).toBe('word');
    expect(buildFlow('WEEK_CLOSE', all).map((s) => s.id)).not.toContain('periodReading');
  });
});

describe('progresso no fluxo', () => {
  const steps = buildFlow('DAY_MORNING', all);
  it('intenção preenchida → abre no banimento', () => {
    expect(steps[firstIncompleteStep(steps, { intention: 'Calma' })]!.id).toBe('morningBanish');
  });
  it('tudo preenchido → closing', () => {
    const v = { intention: 'x', morningBanishName: 'medo', morningBanishDone: true, morningRitualDone: true, sleepGoalMet: true, wakeMood: 4 };
    expect(steps[firstIncompleteStep(steps, v)]!.id).toBe('closing');
  });
  it('banimento com nome mas sem "feito" não está feito', () => {
    const banish = steps.find((s) => s.id === 'morningBanish')!;
    expect(isStepDone(banish, { morningBanishName: 'medo', morningBanishDone: false })).toBe(false);
    expect(isStepDone(banish, { morningBanishName: 'medo', morningBanishDone: true })).toBe(true);
  });
  it('rotas', () => {
    expect(flowFromRoute('day', 'night')).toBe('DAY_NIGHT');
    expect(flowFromRoute('week', 'morning')).toBeNull();
    expect(routeSegment('MONTH_CLOSE')).toBe('close');
  });
});

describe('buildFlow com a jornada (F19)', () => {
  it('etapa 1: manhã só com leitura e intenção; semana sem áreas', () => {
    const unlocked = unlockedSections(NEW_JOURNEY);
    expect(buildFlow('DAY_MORNING', { ...all, unlocked }).map((s) => s.id)).toEqual(['intro', 'reading', 'intention', 'closing']);
    expect(buildFlow('WEEK_PLAN', { ...all, unlocked }).some((s) => s.section === 'weekProjects')).toBe(false);
  });
});

describe('plano do mês: intenção por lua', () => {
  it('as 4 fases (opcionais) vêm depois da intenção e antes das metas por área', () => {
    const ids = buildFlow('MONTH_PLAN', all).map((s) => s.id);
    expect(ids.slice(0, 7)).toEqual(['intro', 'periodReading', 'monthIntention', 'moonNew', 'moonWaxing', 'moonFull', 'moonWaning']);
    expect(ids[7]).toBe('monthProjects-MAGIC');
    expect(buildFlow('MONTH_PLAN', all).filter((s) => s.section === 'monthMoon').every((s) => s.optional)).toBe(true);
  });
});

describe('hábitos do ritual no passo a passo (N5)', () => {
  it('o ritual dá lugar a um passo por hábito, na ordem da pessoa', () => {
    const ids = buildFlow('DAY_MORNING', all, [{ id: 'a', kind: 'CUSTOM' }, { id: 'b', kind: 'CUSTOM' }]).map((s) => s.id);
    expect(ids).toEqual(['intro', 'reading', 'intention', 'morningBanish', 'habit-a', 'habit-b', 'sleep', 'wakeMood', 'closing']);
  });
  it('o hábito de banimento é o passo do banimento, na posição do hábito', () => {
    const steps = buildFlow('DAY_NIGHT', all, [{ id: 'a', kind: 'CUSTOM' }, { id: 'b', kind: 'BANISH' }]);
    expect(steps.map((s) => s.id)).toEqual(['intro', 'habit-a', 'nightBanish', 'gratitude', 'mood', 'reflection', 'summary', 'closing']);
    expect(steps.find((s) => s.id === 'nightBanish')?.habitId).toBe('b');
  });
  it('sem hábitos fica o check do ritual; hábito feito pelo valor', () => {
    expect(buildFlow('DAY_MORNING', all).map((s) => s.id)).toContain('morningRitual');
    const [, , , , habit] = buildFlow('DAY_MORNING', all, [{ id: 'a', kind: 'CUSTOM' }]);
    expect(isStepDone(habit!, { 'ritualHabit.a': true })).toBe(true);
    expect(isStepDone(habit!, {})).toBe(false);
  });
  it('ritual ainda bloqueado na jornada: os hábitos não aparecem', () => {
    const ids = buildFlow('DAY_MORNING', { hasWellbeingConsent: true, unlocked: new Set(['intention' as const]) }, [{ id: 'a', kind: 'CUSTOM' }]).map((s) => s.id);
    expect(ids).not.toContain('habit-a');
  });
});
