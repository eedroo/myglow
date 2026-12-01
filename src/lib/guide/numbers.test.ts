import { describe, expect, it } from 'vitest';
import type { GuideNumbers } from './input';
import { guideNumberRows } from './numbers';

const base = (over: Partial<GuideNumbers> = {}): GuideNumbers => ({
  daysElapsed: 7,
  daysTouched: 0,
  daysComplete: 0,
  bestStreak: 0,
  habits: {},
  glowEarned: 0,
  lessons: 0,
  ...over,
});

describe('guideNumberRows', () => {
  it('compara com o período anterior e soma os banimentos', () => {
    const cur = base({ daysTouched: 5, habits: { morningBanish: { done: 2, of: 7 }, nightBanish: { done: 3, of: 7 } } });
    const prev = base({ daysTouched: 3, habits: { morningBanish: { done: 1, of: 7 } } });
    const rows = guideNumberRows(cur, prev);
    expect(rows.find((r) => r.key === 'daysTouched')).toMatchObject({ current: 5, prev: 3, of: 7 });
    expect(rows.find((r) => r.key === 'banish')).toMatchObject({ current: 5, prev: 1 });
  });

  it('esconde linhas a zero nos dois períodos e o sono sem consentimento', () => {
    const rows = guideNumberRows(base({ glowEarned: 10 }), base());
    expect(rows.map((r) => r.key)).toEqual(['glow']);
  });

  it('mostra o humor com uma casa decimal só com consentimento', () => {
    const wb = { avgMood: 3.4, avgWakeMood: null, sleepGoal: { done: 2, of: 7 } };
    const rows = guideNumberRows(base({ wellbeing: wb }), base({ wellbeing: { ...wb, avgMood: 3.1, sleepGoal: { done: 1, of: 7 } } }));
    expect(rows.find((r) => r.key === 'avgMood')).toMatchObject({ current: 3.4, prev: 3.1, decimals: 1 });
    expect(rows.find((r) => r.key === 'sleepGoal')).toMatchObject({ current: 2, prev: 1 });
  });
});
