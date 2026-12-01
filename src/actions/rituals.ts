'use server';

import { revalidatePath } from 'next/cache';
import type { RitualSlot } from '@prisma/client';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { compareDates, isDateISO, toDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { isSameSet } from '@/lib/rituals/player';
import { RITUAL_MAX_HABITS } from '@/lib/rituals/suggestions';
import { listRitualHabits, type RitualHabitView } from '@/lib/rituals/server';
import {
  createRitualHabitSchema,
  reorderRitualHabitsSchema,
  ritualHabitDoneSchema,
  updateRitualHabitSchema,
  type CreateRitualHabitInput,
} from '@/lib/rituals/validation';

/** N5: hábitos dos rituais da manhã e da noite (criar, editar, apagar, ordenar) e o registo de cada um por dia. */
type ListResult = { ok: true; habits: RitualHabitView[] } | { ok: false; error: string };
type Result = { ok: true } | { ok: false; error: string };

const UNAUTHORIZED = { ok: false, error: 'common.errors.unauthorized' } as const;
const INVALID = { ok: false, error: 'common.errors.generic' } as const;

async function uid(): Promise<string | null> {
  return (await auth())?.user?.id ?? null;
}

async function done(userId: string, slot: RitualSlot): Promise<ListResult> {
  revalidatePath('/rituals');
  return { ok: true, habits: await listRitualHabits(userId, slot) };
}

export async function createRitualHabit(input: CreateRitualHabitInput): Promise<ListResult> {
  const userId = await uid();
  if (!userId) return UNAUTHORIZED;
  const p = createRitualHabitSchema.safeParse(input);
  if (!p.success) return INVALID;
  const { slot, name, durationSec, kind } = p.data;
  const count = await db.ritualHabit.count({ where: { userId, slot } });
  if (count >= RITUAL_MAX_HABITS) return { ok: false, error: 'rituals.errors.tooMany' };
  // Um só banimento por ritual (é ele que marca o banimento do dia).
  if (kind === 'BANISH' && (await db.ritualHabit.count({ where: { userId, slot, kind: 'BANISH' } })) > 0) return INVALID;
  const last = await db.ritualHabit.findFirst({ where: { userId, slot }, orderBy: { position: 'desc' }, select: { position: true } });
  await db.ritualHabit.create({ data: { userId, slot, kind, name, durationSec, position: (last?.position ?? -1) + 1 } });
  return done(userId, slot);
}

export async function updateRitualHabit(input: { id: string; name: string; durationSec: number | null }): Promise<ListResult> {
  const userId = await uid();
  if (!userId) return UNAUTHORIZED;
  const p = updateRitualHabitSchema.safeParse(input);
  if (!p.success) return INVALID;
  const habit = await db.ritualHabit.findFirst({ where: { id: p.data.id, userId }, select: { slot: true } });
  if (!habit) return INVALID;
  await db.ritualHabit.update({ where: { id: p.data.id }, data: { name: p.data.name, durationSec: p.data.durationSec } });
  return done(userId, habit.slot);
}

export async function deleteRitualHabit(id: string): Promise<ListResult> {
  const userId = await uid();
  if (!userId) return UNAUTHORIZED;
  if (typeof id !== 'string' || id.length > 40) return INVALID;
  const habit = await db.ritualHabit.findFirst({ where: { id, userId }, select: { slot: true } });
  if (!habit) return INVALID;
  await db.ritualHabit.delete({ where: { id } });
  return done(userId, habit.slot);
}

/** Nova ordem completa do ritual (tem de ter exactamente os hábitos da pessoa nesse ritual). */
export async function reorderRitualHabits(slot: RitualSlot, ids: string[]): Promise<ListResult> {
  const userId = await uid();
  if (!userId) return UNAUTHORIZED;
  const p = reorderRitualHabitsSchema.safeParse({ slot, ids });
  if (!p.success) return INVALID;
  const current = await db.ritualHabit.findMany({ where: { userId, slot: p.data.slot }, select: { id: true } });
  if (!isSameSet(current.map((h) => h.id), p.data.ids)) return INVALID;
  await db.$transaction(p.data.ids.map((id, position) => db.ritualHabit.update({ where: { id }, data: { position } })));
  return done(userId, p.data.slot);
}

/** Marca (ou desmarca) um hábito do ritual num dia: hoje ou dias passados, nunca futuros. */
export async function setRitualHabitDone(habitId: string, date: DateISO, isDone: boolean): Promise<Result> {
  const userId = await uid();
  if (!userId) return UNAUTHORIZED;
  const p = ritualHabitDoneSchema.safeParse({ habitId, done: isDone });
  if (!p.success || typeof date !== 'string' || !isDateISO(date)) return INVALID;
  const [user, habit] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
    db.ritualHabit.findFirst({ where: { id: p.data.habitId, userId }, select: { id: true } }),
  ]);
  if (!user || !habit) return INVALID;
  if (compareDates(date, todayInTz(user.timezone)) > 0) return { ok: false, error: 'day.errors.futureDate' };
  const key = { habitId_date: { habitId: habit.id, date: toDbDate(date) } };
  if (p.data.done) await db.ritualHabitLog.upsert({ where: key, create: { habitId: habit.id, userId, date: toDbDate(date) }, update: {} });
  else await db.ritualHabitLog.deleteMany({ where: { habitId: habit.id, date: toDbDate(date) } });
  return { ok: true };
}

