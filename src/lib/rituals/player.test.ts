import { describe, expect, it } from 'vitest';
import { firstPendingHabit, formatClock, isSameSet, moveId, remainingRitualSec, timerLeft } from './player';
import { RITUAL_SUGGESTIONS } from './suggestions';
import { createRitualHabitSchema, reorderRitualHabitsSchema } from './validation';

const habits = [
  { id: 'a', durationSec: 120 },
  { id: 'b', durationSec: null },
  { id: 'c', durationSec: 300 },
];

describe('follow along dos rituais', () => {
  it('retoma no primeiro hábito por fazer', () => {
    expect(firstPendingHabit(habits, new Set())).toBe(0);
    expect(firstPendingHabit(habits, new Set(['a']))).toBe(1);
    expect(firstPendingHabit(habits, new Set(['a', 'b', 'c']))).toBe(-1);
  });

  it('soma só os timers por fazer', () => {
    expect(remainingRitualSec(habits, new Set())).toBe(420);
    expect(remainingRitualSec(habits, new Set(['c']))).toBe(120);
  });

  it('formata o relógio', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(65)).toBe('1:05');
    expect(formatClock(59.2)).toBe('1:00');
    expect(formatClock(3725)).toBe('1:02:05');
  });

  it('o timer conta pelo relógio (não por ticks) e pára quando em pausa', () => {
    expect(timerLeft({ endsAt: 10_000, pausedLeft: 0 }, 4_000)).toBe(6);
    expect(timerLeft({ endsAt: 10_000, pausedLeft: 0 }, 12_000)).toBe(0);
    expect(timerLeft({ endsAt: null, pausedLeft: 42 }, 99_999)).toBe(42);
  });

  it('muda a ordem uma posição', () => {
    expect(moveId(['a', 'b', 'c'], 'c', -1)).toEqual(['a', 'c', 'b']);
    expect(moveId(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c']);
    expect(moveId(['a', 'b', 'c'], 'a', 1)).toEqual(['b', 'a', 'c']);
  });

  it('a nova ordem tem os mesmos hábitos', () => {
    expect(isSameSet(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(isSameSet(['a', 'b'], ['a', 'a'])).toBe(false);
    expect(isSameSet(['a', 'b'], ['a', 'x'])).toBe(false);
  });
});

describe('sugestões e validação', () => {
  it('cada ritual sugere um banimento e chaves únicas', () => {
    for (const list of Object.values(RITUAL_SUGGESTIONS)) {
      expect(list.filter((x) => x.kind === 'BANISH')).toHaveLength(1);
      expect(new Set(list.map((x) => x.key)).size).toBe(list.length);
    }
  });

  it('valida nome e timer', () => {
    expect(createRitualHabitSchema.safeParse({ slot: 'MORNING', name: 'Ler', durationSec: 600 }).success).toBe(true);
    expect(createRitualHabitSchema.safeParse({ slot: 'MORNING', name: '  ', durationSec: null }).success).toBe(false);
    expect(createRitualHabitSchema.safeParse({ slot: 'MORNING', name: 'x', durationSec: 5 }).success).toBe(false);
    expect(createRitualHabitSchema.safeParse({ slot: 'NOON', name: 'x', durationSec: null }).success).toBe(false);
    expect(reorderRitualHabitsSchema.safeParse({ slot: 'NIGHT', ids: [] }).success).toBe(false);
  });
});
