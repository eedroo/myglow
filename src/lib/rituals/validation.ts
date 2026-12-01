import { z } from 'zod';

export const ritualSlotSchema = z.enum(['MORNING', 'NIGHT']);
const name = z.string().trim().min(1).max(60);
/** Timer de 10 s a 2 h; null = sem timer. */
const durationSec = z.number().int().min(10).max(7200).nullable();

export const createRitualHabitSchema = z.object({ slot: ritualSlotSchema, name, durationSec, kind: z.enum(['CUSTOM', 'BANISH']).default('CUSTOM') }).strict();
export const updateRitualHabitSchema = z.object({ id: z.string().min(1).max(40), name, durationSec }).strict();
export const reorderRitualHabitsSchema = z.object({ slot: ritualSlotSchema, ids: z.array(z.string().min(1).max(40)).min(1).max(40) }).strict();
export const ritualHabitDoneSchema = z.object({ habitId: z.string().min(1).max(40), done: z.boolean() }).strict();

export type CreateRitualHabitInput = z.input<typeof createRitualHabitSchema>;
