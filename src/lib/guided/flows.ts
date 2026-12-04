import type { GuidedFlow, ProjectArea } from '@prisma/client';
import { PROJECT_AREAS } from '@/types/week';
import { isSectionAvailable, type SectionContext, type SectionKey } from './sections';

/**
 * Fluxos do modo guiado como dados (F18). Puro. Um passo por ecrã; cada passo grava pelos hooks da vista normal.
 * `field` é a chave nos valores achatados do runner: campos do diário (`intention`, `morningBanishName`…) ou do
 * período (`intention`, `reflection`, `word`, `projects.MAGIC`…).
 */
export type { GuidedFlow };

export type StepKind = 'intro' | 'reading' | 'text' | 'banish' | 'check' | 'scale' | 'bodyChecks' | 'word' | 'habit' | 'closing';

export interface GuidedStep {
  id: string;
  kind: StepKind;
  section: SectionKey | null;
  field?: string;
  area?: ProjectArea;
  /** Plano da semana: o dia (0 = domingo) do passo da intenção dia a dia. */
  day?: number;
  /** N5: hábito do ritual (manhã ou noite) que este passo representa. */
  habitId?: string;
  optional: boolean;
}

/** N5: os hábitos do ritual do fluxo (manhã ou noite), pela ordem da pessoa. */
export interface FlowRitualHabit {
  id: string;
  kind: 'CUSTOM' | 'BANISH';
}

export const GUIDED_FLOWS: GuidedFlow[] = ['DAY_MORNING', 'DAY_BODY', 'DAY_NIGHT', 'WEEK_PLAN', 'WEEK_CLOSE', 'MONTH_PLAN', 'MONTH_CLOSE', 'YEAR_PLAN', 'YEAR_CLOSE'];

const step = (id: string, kind: StepKind, section: SectionKey, field?: string, optional = false): GuidedStep => ({ id, kind, section, ...(field && { field }), optional });
const areas = (section: SectionKey): GuidedStep[] =>
  PROJECT_AREAS.map((area) => ({ id: `${section}-${area}`, kind: 'text', section, field: `projects.${area}`, area, optional: true }));

/** Plano da semana: um passo por dia (domingo a sábado), com o campo `day.N` (intenção desse dia no planner). */
const weekDaySteps = (): GuidedStep[] =>
  Array.from({ length: 7 }, (_, day) => ({ id: `weekDay-${day}`, kind: 'text' as const, section: 'weekDays' as const, field: `day.${day}`, day, optional: true }));

const MIDDLE: Record<GuidedFlow, GuidedStep[]> = {
  DAY_MORNING: [
    step('reading', 'reading', 'reading'),
    step('intention', 'text', 'intention', 'intention'),
    step('morningBanish', 'banish', 'morningBanish', 'morningBanishName'),
    step('morningRitual', 'check', 'morningRitual', 'morningRitualDone'),
    step('sleep', 'check', 'sleep', 'sleepGoalMet'),
    step('wakeMood', 'scale', 'wakeMood', 'wakeMood'),
  ],
  DAY_BODY: [step('body', 'bodyChecks', 'body')],
  DAY_NIGHT: [
    step('nightReading', 'reading', 'nightReading'),
    step('nightBanish', 'banish', 'nightBanish', 'nightBanishName'),
    step('nightRitual', 'check', 'nightRitual', 'nightRitualDone'),
    step('gratitude', 'text', 'gratitude', 'gratitude'),
    step('mood', 'scale', 'mood', 'mood'),
    step('reflection', 'text', 'reflection', 'reflection'),
    step('summary', 'text', 'summary', 'summary', true),
  ],
  // Antes de planear: a leitura pessoal do período, as datas e fases da lua e os rituais.
  // A intenção da semana é o grande brainstorm (com dicas por área); depois, a intenção de cada dia. As áreas da semana
  // ficaram guardadas (`HIDDEN_SECTIONS`), por isso não aparecem.
  WEEK_PLAN: [
    step('periodReading', 'reading', 'reading'),
    step('weekIntention', 'text', 'weekIntention', 'intention'),
    ...weekDaySteps(),
    ...areas('weekProjects'),
  ],
  WEEK_CLOSE: [step('weekReflection', 'text', 'weekReflection', 'reflection')],
  MONTH_PLAN: [
    step('periodReading', 'reading', 'reading'),
    step('monthIntention', 'text', 'monthIntention', 'intention'),
    // Intenção por lua, antes das metas por área: começar, fazer crescer, celebrar e soltar.
    step('moonNew', 'text', 'monthMoon', 'moonNew', true),
    step('moonWaxing', 'text', 'monthMoon', 'moonWaxing', true),
    step('moonFull', 'text', 'monthMoon', 'moonFull', true),
    step('moonWaning', 'text', 'monthMoon', 'moonWaning', true),
    ...areas('monthProjects'),
  ],
  MONTH_CLOSE: [step('monthReflection', 'text', 'monthReflection', 'reflection')],
  YEAR_PLAN: [step('periodReading', 'reading', 'reading'), step('yearWord', 'word', 'yearWord', 'word'), step('yearIntention', 'text', 'yearIntention', 'intention'), ...areas('yearProjects')],
  YEAR_CLOSE: [step('yearReflection', 'text', 'yearReflection', 'reflection')],
};

const INTRO: GuidedStep = { id: 'intro', kind: 'intro', section: null, optional: false };
const CLOSING: GuidedStep = { id: 'closing', kind: 'closing', section: null, optional: false };

const RITUAL_OF: Partial<Record<GuidedFlow, { ritual: SectionKey; banish: SectionKey }>> = {
  DAY_MORNING: { ritual: 'morningRitual', banish: 'morningBanish' },
  DAY_NIGHT: { ritual: 'nightRitual', banish: 'nightBanish' },
};

/**
 * N5: com hábitos no ritual, o passo do ritual dá lugar a um passo por hábito (na ordem da pessoa). O hábito de
 * banimento é o próprio passo do banimento (com o timer), que sai da posição antiga.
 */
function withRitualHabits(flow: GuidedFlow, steps: GuidedStep[], habits: FlowRitualHabit[]): GuidedStep[] {
  const keys = RITUAL_OF[flow];
  const at = keys ? steps.findIndex((s) => s.section === keys.ritual) : -1;
  if (!keys || at === -1 || habits.length === 0) return steps;
  const banishStep = steps.find((s) => s.section === keys.banish);
  const habitSteps = habits.map((h): GuidedStep =>
    h.kind === 'BANISH' && banishStep
      ? { ...banishStep, habitId: h.id }
      : { id: `habit-${h.id}`, kind: 'habit', section: keys.ritual, field: `ritualHabit.${h.id}`, habitId: h.id, optional: true },
  );
  const merged = [...steps.slice(0, at), ...habitSteps, ...steps.slice(at + 1)];
  const banishInRitual = habitSteps.some((s) => s.kind === 'banish');
  return banishInRitual ? merged.filter((s) => !(s.kind === 'banish' && !s.habitId)) : merged;
}

/** Passos do fluxo: intro, os disponíveis (`isSectionAvailable`) e closing; na manhã e na noite, os hábitos do ritual. */
export function buildFlow(flow: GuidedFlow, ctx: SectionContext, habits: FlowRitualHabit[] = []): GuidedStep[] {
  const middle = MIDDLE[flow].filter((s) => s.section && isSectionAvailable(s.section, ctx));
  return [INTRO, ...withRitualHabits(flow, middle, habits), CLOSING];
}

const filled = (v: unknown) => typeof v === 'string' && v.trim() !== '';

/** Passo feito pelos valores actuais. Intro e leitura nunca prendem; closing nunca está "feito". */
export function isStepDone(s: GuidedStep, values: Record<string, unknown>): boolean {
  const v = s.field ? values[s.field] : undefined;
  switch (s.kind) {
    case 'intro':
    case 'reading':
      return true;
    case 'closing':
      return false;
    case 'text':
    case 'word':
      return filled(v);
    case 'banish':
      return filled(v) && values[s.field!.replace(/Name$/, 'Done')] === true;
    case 'check':
    case 'habit':
      return v === true;
    case 'scale':
      return typeof v === 'number';
    case 'bodyChecks':
      return values.stretchDone === true && values.workoutDone === true && values.waterDone === true;
  }
}

/** Abre no primeiro passo por fazer (depois da intro); com tudo feito, no closing. */
export function firstIncompleteStep(steps: GuidedStep[], values: Record<string, unknown>): number {
  const i = steps.findIndex((s) => s.kind !== 'intro' && !isStepDone(s, values));
  return i === -1 ? steps.length - 1 : i;
}

/** Fluxo a partir do segmento da rota (`morning`, `plan`…). */
export function flowFromRoute(kind: 'day' | 'week' | 'month' | 'year', segment: string): GuidedFlow | null {
  const map: Record<string, Record<string, GuidedFlow>> = {
    day: { morning: 'DAY_MORNING', body: 'DAY_BODY', night: 'DAY_NIGHT' },
    week: { plan: 'WEEK_PLAN', close: 'WEEK_CLOSE' },
    month: { plan: 'MONTH_PLAN', close: 'MONTH_CLOSE' },
    year: { plan: 'YEAR_PLAN', close: 'YEAR_CLOSE' },
  };
  return map[kind]?.[segment] ?? null;
}

/** Segmento da rota de um fluxo (`DAY_MORNING` → `morning`). */
export const routeSegment = (flow: GuidedFlow) => flow.split('_')[1]!.toLowerCase();
