import { z } from 'zod';
import { isDateISO } from '@/lib/dates';
import { ROTINA_COLORS, ROTINA_DAY_PARTS, ROTINA_FREQUENCIES, ROTINA_ICONS, ROTINA_MAX_INTERVAL, ROTINA_MAX_STEPS } from './types';

const id = z.string().min(1).max(40);
const dateISO = z.string().refine(isDateISO);

export const rotinaListSchema = z.object({
  name: z.string().trim().min(1).max(40),
  color: z.enum(ROTINA_COLORS),
  icon: z.enum(ROTINA_ICONS),
});
export type RotinaListInput = z.infer<typeof rotinaListSchema>;

export const rotinaUpdateListSchema = rotinaListSchema.extend({ id });

/**
 * Tarefa: a regra é normalizada aqui — `weekdays` só no semanal (ordenados, sem repetidos), `monthDay` só no mensal.
 * Semanal sem dias = qualquer dia da semana; mensal sem dia = qualquer dia do mês.
 */
export const rotinaTaskSchema = z
  .object({
    listId: id,
    title: z.string().trim().min(1).max(80),
    notes: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .transform((v) => (v ? v : null)),
    frequency: z.enum(ROTINA_FREQUENCIES),
    interval: z.number().int().min(1).max(ROTINA_MAX_INTERVAL),
    weekdays: z.array(z.number().int().min(0).max(6)).max(7),
    monthDay: z.number().int().min(1).max(31).nullable(),
    dayPart: z.enum(ROTINA_DAY_PARTS),
    minutes: z.number().int().min(1).max(600).nullable(),
    startDate: dateISO.nullable(),
    /** Passos na ordem; `id` dos que já existem (para manter o histórico), `null` nos novos. */
    steps: z
      .array(z.object({ id: id.nullable(), title: z.string().trim().min(1).max(80) }))
      .max(ROTINA_MAX_STEPS)
      .default([]),
  })
  .transform((t) => ({
    ...t,
    weekdays: t.frequency === 'WEEKLY' ? Array.from(new Set(t.weekdays)).sort((a, b) => a - b) : [],
    monthDay: t.frequency === 'MONTHLY' ? t.monthDay : null,
  }));
export type RotinaTaskInput = z.input<typeof rotinaTaskSchema>;

export const rotinaUpdateTaskSchema = z.object({ id, task: rotinaTaskSchema, paused: z.boolean() });

export const rotinaCheckSchema = z.object({ taskId: id, occurrence: dateISO, done: z.boolean() });
export type RotinaCheckInput = z.infer<typeof rotinaCheckSchema>;

export const rotinaStepCheckSchema = z.object({ stepId: id, occurrence: dateISO, done: z.boolean() });
export type RotinaStepCheckInput = z.infer<typeof rotinaStepCheckSchema>;

/** Agendar uma flexível para um dia do seu período (`day: null` tira o dia). */
export const rotinaPlanSchema = z.object({ taskId: id, occurrence: dateISO, day: dateISO.nullable() });
export type RotinaPlanInput = z.infer<typeof rotinaPlanSchema>;
