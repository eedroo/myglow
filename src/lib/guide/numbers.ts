import type { GuideNumbers } from './input';

/** Linhas do slide "em números" do Guia: valor do período e do anterior (calculados pela app, nunca pela IA). */
export type GuideNumberRow = { key: string; current: number | null; prev: number | null; of?: number; decimals?: number };

export function guideNumberRows(cur: GuideNumbers, prev: GuideNumbers): GuideNumberRow[] {
  const h = (k: string) => cur.habits[k]?.done ?? 0;
  const p = (k: string) => prev.habits[k]?.done ?? 0;
  const rows: GuideNumberRow[] = [
    { key: 'daysTouched', current: cur.daysTouched, prev: prev.daysTouched, of: cur.daysElapsed },
    { key: 'daysComplete', current: cur.daysComplete, prev: prev.daysComplete, of: cur.daysElapsed },
    { key: 'bestStreak', current: cur.bestStreak, prev: prev.bestStreak },
    { key: 'morningRitual', current: h('morningRitual'), prev: p('morningRitual'), of: cur.daysElapsed },
    { key: 'nightRitual', current: h('nightRitual'), prev: p('nightRitual'), of: cur.daysElapsed },
    { key: 'banish', current: h('morningBanish') + h('nightBanish'), prev: p('morningBanish') + p('nightBanish') },
    { key: 'stretch', current: h('stretch'), prev: p('stretch'), of: cur.daysElapsed },
    { key: 'workout', current: h('workout'), prev: p('workout'), of: cur.daysElapsed },
    { key: 'water', current: h('water'), prev: p('water'), of: cur.daysElapsed },
  ];
  if (cur.wellbeing) {
    rows.push({ key: 'sleepGoal', current: cur.wellbeing.sleepGoal.done, prev: prev.wellbeing?.sleepGoal.done ?? null, of: cur.daysElapsed });
    if (cur.wellbeing.avgMood !== null) rows.push({ key: 'avgMood', current: cur.wellbeing.avgMood, prev: prev.wellbeing?.avgMood ?? null, decimals: 1 });
  }
  rows.push({ key: 'glow', current: cur.glowEarned, prev: prev.glowEarned }, { key: 'lessons', current: cur.lessons, prev: prev.lessons });
  // Linhas a zero nos dois períodos não dizem nada.
  return rows.filter((r) => (r.current ?? 0) > 0 || (r.prev ?? 0) > 0);
}
