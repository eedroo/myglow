import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/auth';
import { dbToAppLocale, type AppLocale } from '@/i18n/locales';
import { db } from '@/lib/db';
import { fromDbDate, toDbDate, todayInTz, type DateISO } from '@/lib/dates';
import { getEntitlements } from '@/lib/entitlements/server';
import { checkKey, type RotinaContext } from './plan';
import { ROTINA_COLORS, ROTINA_ICONS, type RotinaColor, type RotinaIcon, type RotinaListDef, type RotinaTaskDef } from './types';

/** Leitura da Rotina no servidor (Prisma só aqui e nas actions). */

export async function hasRotina(userId: string): Promise<boolean> {
  return (await getEntitlements(userId)).features.rotina;
}

const asColor = (c: string): RotinaColor => ((ROTINA_COLORS as readonly string[]).includes(c) ? (c as RotinaColor) : 'blue');
const asIcon = (i: string): RotinaIcon => ((ROTINA_ICONS as readonly string[]).includes(i) ? (i as RotinaIcon) : 'list');

export async function rotinaUser(userId: string): Promise<{ timezone: string; today: DateISO } | null> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { timezone: true } });
  return user ? { timezone: user.timezone, today: todayInTz(user.timezone) } : null;
}

export async function listRotinaLists(userId: string): Promise<RotinaListDef[]> {
  const rows = await db.rotinaList.findMany({
    where: { userId },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, name: true, color: true, icon: true },
  });
  return rows.map((r) => ({ ...r, color: asColor(r.color), icon: asIcon(r.icon) }));
}

export async function listRotinaTasks(userId: string, listId?: string): Promise<RotinaTaskDef[]> {
  const rows = await db.rotinaTask.findMany({
    where: { userId, ...(listId ? { listId } : {}) },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true, listId: true, title: true, notes: true, frequency: true, interval: true, weekdays: true,
      monthDay: true, dayPart: true, minutes: true, startDate: true, pausedAt: true,
    },
  });
  return rows.map(({ startDate, pausedAt, ...r }) => ({ ...r, startDate: fromDbDate(startDate), paused: pausedAt !== null }));
}

/** Tarefas activas (não pausadas) por lista. */
export async function countRotinaTasksByList(userId: string): Promise<Map<string, number>> {
  const rows = await db.rotinaTask.groupBy({ by: ['listId'], where: { userId, pausedAt: null }, _count: { _all: true } });
  return new Map(rows.map((r) => [r.listId, r._count._all]));
}

/** Tarefas, listas e checks com ocorrência em `[from, to]`. */
export async function loadRotina(userId: string, from: DateISO, to: DateISO): Promise<RotinaContext> {
  const [lists, tasks, checks] = await Promise.all([
    listRotinaLists(userId),
    listRotinaTasks(userId),
    db.rotinaCheck.findMany({
      where: { userId, occurrence: { gte: toDbDate(from), lte: toDbDate(to) } },
      select: { taskId: true, occurrence: true },
    }),
  ]);
  return { lists, tasks, checks: new Set(checks.map((c) => checkKey(c.taskId, fromDbDate(c.occurrence)))) };
}

/** Contexto das páginas da Rotina: sessão, recurso `rotina`, hoje no fuso da pessoa e língua. */
export async function rotinaPage(): Promise<{ userId: string; today: DateISO; locale: AppLocale }> {
  const session = await auth();
  if (!session?.user) redirect('/login');
  const [user, allowed] = await Promise.all([rotinaUser(session.user.id), hasRotina(session.user.id)]);
  if (!user) redirect('/login');
  if (!allowed) notFound(); // o layout já o faz, mas página e layout correm em paralelo
  return { userId: session.user.id, today: user.today, locale: dbToAppLocale(session.user.locale) };
}
