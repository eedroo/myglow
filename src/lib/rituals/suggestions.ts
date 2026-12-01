import type { RitualHabitKind, RitualSlot } from '@prisma/client';

/** Uma sugestão de hábito: o nome vem de `rituals.suggestions.<key>` na língua da pessoa (gravado ao adicionar). */
export interface RitualSuggestion {
  key: string;
  durationSec: number | null;
  kind: RitualHabitKind;
}

const s = (key: string, min: number | null, kind: RitualHabitKind = 'CUSTOM'): RitualSuggestion => ({ key, durationSec: min === null ? null : min * 60, kind });

export const RITUAL_SUGGESTIONS: Record<RitualSlot, RitualSuggestion[]> = {
  MORNING: [
    s('water', null),
    s('makeBed', null),
    s('brushTeeth', 2),
    s('skincare', 3),
    s('breathing', 3),
    s('stretch', 5),
    s('banish', 5, 'BANISH'),
    s('meditation', 10),
    s('sunlight', 5),
    s('morningPages', 10),
    s('reading', 15),
    s('affirmation', null),
    s('prayer', 5),
    s('tarot', 5),
  ],
  NIGHT: [
    s('screensOff', null),
    s('tidy', 5),
    s('tomorrow', 5),
    s('brushTeeth', 2),
    s('skincare', 5),
    s('tea', null),
    s('banish', 5, 'BANISH'),
    s('journal', 5),
    s('gratitude', 3),
    s('reading', 20),
    s('gentleStretch', 5),
    s('breathing478', 3),
    s('meditation', 10),
    s('candle', 5),
  ],
};

/** Minutos oferecidos para o timer (0 = sem timer). */
export const RITUAL_TIMER_MINUTES = [0, 1, 2, 3, 5, 10, 15, 20, 25, 30, 45, 60] as const;

export const RITUAL_MAX_HABITS = 20;
