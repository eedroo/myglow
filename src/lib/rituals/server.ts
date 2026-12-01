import 'server-only';
import type { RitualSlot } from '@prisma/client';
import { db } from '@/lib/db';
import { toDbDate, type DateISO } from '@/lib/dates';

export interface RitualHabitView {
  id: string;
  kind: 'CUSTOM' | 'BANISH';
  name: string;
  durationSec: number | null;
}

const SELECT = { id: true, kind: true, name: true, durationSec: true } as const;

/** Os hábitos de um ritual, na ordem da pessoa. */
export async function listRitualHabits(userId: string, slot: RitualSlot): Promise<RitualHabitView[]> {
  return db.ritualHabit.findMany({ where: { userId, slot }, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }], select: SELECT });
}

/** O ritual num dia: hábitos e os que já estão feitos (para retomar o follow along). */
export async function ritualDay(userId: string, slot: RitualSlot, date: DateISO): Promise<{ habits: RitualHabitView[]; doneIds: string[] }> {
  const [habits, logs] = await Promise.all([
    listRitualHabits(userId, slot),
    db.ritualHabitLog.findMany({ where: { userId, date: toDbDate(date), habit: { slot } }, select: { habitId: true } }),
  ]);
  return { habits, doneIds: logs.map((l) => l.habitId) };
}
