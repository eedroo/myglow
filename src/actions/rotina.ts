'use server';

import { revalidatePath } from 'next/cache';
import { getTranslations } from 'next-intl/server';
import { auth } from '@/auth';
import { db } from '@/lib/db';
import { addDays, compareDates, fromDbDate, toDbDate, todayInTz } from '@/lib/dates';
import { getEntitlements } from '@/lib/entitlements/server';
import { isFlexible, isValidOccurrence } from '@/lib/rotina/recurrence';
import { monthOf, monthRange } from '@/lib/weeks';
import { rotinaTemplate } from '@/lib/rotina/templates';
import { ROTINA_MAX_LISTS, ROTINA_MAX_TASKS_PER_LIST } from '@/lib/rotina/types';
import {
  rotinaCheckSchema,
  rotinaListSchema,
  rotinaPlanSchema,
  rotinaStepCheckSchema,
  rotinaTaskSchema,
  rotinaUpdateListSchema,
  rotinaUpdateTaskSchema,
  type RotinaCheckInput,
  type RotinaListInput,
  type RotinaPlanInput,
  type RotinaStepCheckInput,
  type RotinaTaskInput,
} from '@/lib/rotina/validation';

/** Rotina: listas, tarefas e checks. Só com o recurso `rotina` (verificado em cada action, no servidor). */
type Result = { ok: true } | { ok: false; error: string };
type IdResult = { ok: true; id: string } | { ok: false; error: string };

const UNAUTHORIZED = { ok: false, error: 'common.errors.unauthorized' } as const;
const INVALID = { ok: false, error: 'common.errors.generic' } as const;

/** Pessoa com sessão e com a Rotina liberada (+ o fuso, para o "hoje"). */
async function rotinaUserOrNull(): Promise<{ id: string; timezone: string } | null> {
  const id = (await auth())?.user?.id;
  if (!id) return null;
  const [ent, user] = await Promise.all([getEntitlements(id), db.user.findUnique({ where: { id }, select: { timezone: true } })]);
  return ent.features.rotina && user ? { id, timezone: user.timezone } : null;
}

const refresh = () => revalidatePath('/rotina', 'layout');

// ─── Listas ───

export async function createRotinaList(input: RotinaListInput): Promise<IdResult> {
  const user = await rotinaUserOrNull();
  if (!user) return UNAUTHORIZED;
  const p = rotinaListSchema.safeParse(input);
  if (!p.success) return INVALID;
  if ((await db.rotinaList.count({ where: { userId: user.id } })) >= ROTINA_MAX_LISTS) return { ok: false, error: 'rotina.errors.tooManyLists' };
  const last = await db.rotinaList.findFirst({ where: { userId: user.id }, orderBy: { position: 'desc' }, select: { position: true } });
  const list = await db.rotinaList.create({ data: { userId: user.id, ...p.data, position: (last?.position ?? -1) + 1 }, select: { id: true } });
  refresh();
  return { ok: true, id: list.id };
}

export async function updateRotinaList(input: RotinaListInput & { id: string }): Promise<Result> {
  const user = await rotinaUserOrNull();
  if (!user) return UNAUTHORIZED;
  const p = rotinaUpdateListSchema.safeParse(input);
  if (!p.success) return INVALID;
  const { id, ...data } = p.data;
  const res = await db.rotinaList.updateMany({ where: { id, userId: user.id }, data });
  if (res.count === 0) return INVALID;
  refresh();
  return { ok: true };
}

/** Apaga a lista com as tarefas e os checks (cascata). */
export async function deleteRotinaList(id: string): Promise<Result> {
  const user = await rotinaUserOrNull();
  if (!user) return UNAUTHORIZED;
  if (typeof id !== 'string' || id.length > 40) return INVALID;
  const res = await db.rotinaList.deleteMany({ where: { id, userId: user.id } });
  if (res.count === 0) return INVALID;
  refresh();
  return { ok: true };
}

/** Cria uma lista a partir de um modelo, com os nomes na língua da pessoa. */
export async function createRotinaFromTemplate(key: string): Promise<IdResult> {
  const user = await rotinaUserOrNull();
  if (!user) return UNAUTHORIZED;
  const tpl = typeof key === 'string' ? rotinaTemplate(key) : null;
  if (!tpl) return INVALID;
  if ((await db.rotinaList.count({ where: { userId: user.id } })) >= ROTINA_MAX_LISTS) return { ok: false, error: 'rotina.errors.tooManyLists' };
  const t = await getTranslations(`rotina.templates.${tpl.key}`);
  const today = toDbDate(todayInTz(user.timezone));
  const last = await db.rotinaList.findFirst({ where: { userId: user.id }, orderBy: { position: 'desc' }, select: { position: true } });
  const list = await db.rotinaList.create({
    data: {
      userId: user.id,
      name: t('name'),
      color: tpl.color,
      icon: tpl.icon,
      position: (last?.position ?? -1) + 1,
      tasks: {
        create: tpl.tasks.map((task, position) => ({
          userId: user.id,
          title: t(`tasks.${task.key}`),
          frequency: task.frequency,
          interval: task.interval ?? 1,
          weekdays: task.weekdays ?? [],
          monthDay: task.monthDay ?? null,
          dayPart: task.dayPart,
          minutes: task.minutes ?? null,
          startDate: today,
          position,
          steps: { create: (task.steps ?? []).map((key, i) => ({ userId: user.id, title: t(`steps.${key}`), position: i })) },
        })),
      },
    },
    select: { id: true },
  });
  refresh();
  return { ok: true, id: list.id };
}

// ─── Tarefas ───

export async function createRotinaTask(input: RotinaTaskInput): Promise<Result> {
  const user = await rotinaUserOrNull();
  if (!user) return UNAUTHORIZED;
  const p = rotinaTaskSchema.safeParse(input);
  if (!p.success) return INVALID;
  const { startDate, steps, ...data } = p.data;
  const list = await db.rotinaList.findFirst({ where: { id: data.listId, userId: user.id }, select: { id: true } });
  if (!list) return INVALID;
  const count = await db.rotinaTask.count({ where: { listId: list.id } });
  if (count >= ROTINA_MAX_TASKS_PER_LIST) return { ok: false, error: 'rotina.errors.tooManyTasks' };
  const last = await db.rotinaTask.findFirst({ where: { listId: list.id }, orderBy: { position: 'desc' }, select: { position: true } });
  await db.rotinaTask.create({
    data: {
      userId: user.id,
      ...data,
      startDate: toDbDate(startDate ?? todayInTz(user.timezone)),
      position: (last?.position ?? -1) + 1,
      steps: { create: steps.map((st, position) => ({ userId: user.id, title: st.title, position })) },
    },
  });
  refresh();
  return { ok: true };
}

/** Editar a tarefa (e pausar/retomar). Os checks antigos ficam. */
export async function updateRotinaTask(input: { id: string; task: RotinaTaskInput; paused: boolean }): Promise<Result> {
  const user = await rotinaUserOrNull();
  if (!user) return UNAUTHORIZED;
  const p = rotinaUpdateTaskSchema.safeParse(input);
  if (!p.success) return INVALID;
  const { id, task, paused } = p.data;
  const current = await db.rotinaTask.findFirst({ where: { id, userId: user.id }, select: { pausedAt: true, startDate: true } });
  if (!current) return INVALID;
  const list = await db.rotinaList.findFirst({ where: { id: task.listId, userId: user.id }, select: { id: true } });
  if (!list) return INVALID;
  const { startDate, steps, ...data } = task;
  // Passos: os que vêm com id desta tarefa mantêm-se (e o histórico); os novos criam-se; os que saíram apagam-se.
  const existing = new Set((await db.rotinaStep.findMany({ where: { taskId: id }, select: { id: true } })).map((st) => st.id));
  const kept = steps.filter((st) => st.id && existing.has(st.id)).map((st) => st.id as string);
  await db.$transaction([
    db.rotinaTask.update({
      where: { id },
      data: {
        ...data,
        startDate: startDate ? toDbDate(startDate) : current.startDate,
        pausedAt: paused ? (current.pausedAt ?? new Date()) : null,
      },
    }),
    db.rotinaStep.deleteMany({ where: { taskId: id, id: { notIn: kept } } }),
    ...steps.map((st, position) =>
      st.id && existing.has(st.id)
        ? db.rotinaStep.update({ where: { id: st.id }, data: { title: st.title, position } })
        : db.rotinaStep.create({ data: { taskId: id, userId: user.id, title: st.title, position } }),
    ),
  ]);
  refresh();
  return { ok: true };
}

export async function deleteRotinaTask(id: string): Promise<Result> {
  const user = await rotinaUserOrNull();
  if (!user) return UNAUTHORIZED;
  if (typeof id !== 'string' || id.length > 40) return INVALID;
  const res = await db.rotinaTask.deleteMany({ where: { id, userId: user.id } });
  if (res.count === 0) return INVALID;
  refresh();
  return { ok: true };
}

/** Subir ou descer uma tarefa dentro do seu grupo na lista. */
export async function moveRotinaTask(id: string, direction: 'up' | 'down'): Promise<Result> {
  const user = await rotinaUserOrNull();
  if (!user) return UNAUTHORIZED;
  if (typeof id !== 'string' || id.length > 40 || (direction !== 'up' && direction !== 'down')) return INVALID;
  const task = await db.rotinaTask.findFirst({ where: { id, userId: user.id }, select: { listId: true, frequency: true } });
  if (!task) return INVALID;
  // A lista mostra-se em grupos (diárias, semanais, mensais): troca com a vizinha do mesmo grupo.
  const all = await db.rotinaTask.findMany({
    where: { listId: task.listId },
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, frequency: true },
  });
  const ids = all.map((t) => t.id);
  const group = all.filter((t) => t.frequency === task.frequency).map((t) => t.id);
  const g = group.indexOf(id);
  const other = group[direction === 'up' ? g - 1 : g + 1];
  if (g < 0 || !other) return { ok: true };
  const i = ids.indexOf(id);
  const j = ids.indexOf(other);
  ids[i] = other;
  ids[j] = id;
  await db.$transaction(ids.map((tid, position) => db.rotinaTask.update({ where: { id: tid }, data: { position } })));
  refresh();
  return { ok: true };
}

// ─── Checks ───

/** Marcar ou desmarcar uma ocorrência (dia, semana ou mês). Só ocorrências que a regra da tarefa produz. */
export async function setRotinaCheck(input: RotinaCheckInput): Promise<Result> {
  const user = await rotinaUserOrNull();
  if (!user) return UNAUTHORIZED;
  const p = rotinaCheckSchema.safeParse(input);
  if (!p.success) return INVALID;
  const { taskId, occurrence, done } = p.data;
  const task = await db.rotinaTask.findFirst({
    where: { id: taskId, userId: user.id },
    select: { frequency: true, interval: true, weekdays: true, monthDay: true, startDate: true },
  });
  if (!task) return INVALID;
  if (!isValidOccurrence({ ...task, startDate: fromDbDate(task.startDate) }, occurrence)) return INVALID;
  const occ = toDbDate(occurrence);
  if (done) {
    await db.rotinaCheck.upsert({
      where: { taskId_occurrence: { taskId, occurrence: occ } },
      create: { taskId, userId: user.id, occurrence: occ, doneOn: toDbDate(todayInTz(user.timezone)) },
      update: {},
    });
  } else {
    await db.rotinaCheck.deleteMany({ where: { taskId, occurrence: occ, userId: user.id } });
  }
  refresh();
  return { ok: true };
}

/** Regra da tarefa da pessoa (para validar ocorrências), ou `null`. */
async function taskRule(userId: string, taskId: string) {
  const task = await db.rotinaTask.findFirst({
    where: { id: taskId, userId },
    select: { frequency: true, interval: true, weekdays: true, monthDay: true, startDate: true },
  });
  return task ? { ...task, startDate: fromDbDate(task.startDate) } : null;
}

/**
 * Marcar um passo numa ocorrência. Com todos os passos feitos, a tarefa fica feita;
 * desmarcar um passo desmarca a tarefa (já não está completa).
 */
export async function setRotinaStepCheck(input: RotinaStepCheckInput): Promise<Result> {
  const user = await rotinaUserOrNull();
  if (!user) return UNAUTHORIZED;
  const p = rotinaStepCheckSchema.safeParse(input);
  if (!p.success) return INVALID;
  const { stepId, occurrence, done } = p.data;
  const step = await db.rotinaStep.findFirst({ where: { id: stepId, userId: user.id }, select: { taskId: true } });
  if (!step) return INVALID;
  const rule = await taskRule(user.id, step.taskId);
  if (!rule || !isValidOccurrence(rule, occurrence)) return INVALID;
  const occ = toDbDate(occurrence);
  if (done) {
    await db.rotinaStepCheck.upsert({
      where: { stepId_occurrence: { stepId, occurrence: occ } },
      create: { stepId, userId: user.id, occurrence: occ },
      update: {},
    });
    const [steps, doneSteps] = await Promise.all([
      db.rotinaStep.count({ where: { taskId: step.taskId } }),
      db.rotinaStepCheck.count({ where: { occurrence: occ, step: { taskId: step.taskId } } }),
    ]);
    if (doneSteps >= steps) {
      await db.rotinaCheck.upsert({
        where: { taskId_occurrence: { taskId: step.taskId, occurrence: occ } },
        create: { taskId: step.taskId, userId: user.id, occurrence: occ, doneOn: toDbDate(todayInTz(user.timezone)) },
        update: {},
      });
    }
  } else {
    await db.$transaction([
      db.rotinaStepCheck.deleteMany({ where: { stepId, occurrence: occ, userId: user.id } }),
      db.rotinaCheck.deleteMany({ where: { taskId: step.taskId, occurrence: occ, userId: user.id } }),
    ]);
  }
  refresh();
  return { ok: true };
}

/** Agendar uma tarefa flexível para um dia do seu período (semana ou mês), ou tirar o dia (`day: null`). */
export async function setRotinaPlan(input: RotinaPlanInput): Promise<Result> {
  const user = await rotinaUserOrNull();
  if (!user) return UNAUTHORIZED;
  const p = rotinaPlanSchema.safeParse(input);
  if (!p.success) return INVALID;
  const { taskId, occurrence, day } = p.data;
  const rule = await taskRule(user.id, taskId);
  if (!rule || !isFlexible(rule) || !isValidOccurrence(rule, occurrence)) return INVALID;
  const occ = toDbDate(occurrence);
  if (day === null) {
    await db.rotinaPlan.deleteMany({ where: { taskId, occurrence: occ, userId: user.id } });
  } else {
    const { year, month } = monthOf(occurrence);
    const end = rule.frequency === 'WEEKLY' ? addDays(occurrence, 6) : monthRange(year, month).to;
    if (compareDates(day, occurrence) < 0 || compareDates(day, end) > 0) return INVALID;
    await db.rotinaPlan.upsert({
      where: { taskId_occurrence: { taskId, occurrence: occ } },
      create: { taskId, userId: user.id, occurrence: occ, day: toDbDate(day) },
      update: { day: toDbDate(day) },
    });
  }
  refresh();
  return { ok: true };
}
