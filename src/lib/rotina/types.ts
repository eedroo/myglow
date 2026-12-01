import type { DateISO } from '@/lib/dates';

/**
 * Rotina (recurso escondido `rotina`): organizador de rotinas da casa, da pele, da roupa, da comida…
 * Módulo pensado para sair do MYGLOW: tudo o que é da Rotina vive em `src/lib/rotina`, `src/components/rotina`,
 * `src/actions/rotina.ts`, `src/app/(rotina)`, CSS `rotina-*` e o namespace `rotina` das mensagens
 * (inventário em `docs/ROTINA.md`). Este ficheiro não importa nada do Prisma: serve o cliente e o servidor.
 */

export const ROTINA_FREQUENCIES = ['DAILY', 'WEEKLY', 'MONTHLY'] as const;
export type RotinaFrequency = (typeof ROTINA_FREQUENCIES)[number];

/** Parte do dia em que a tarefa costuma ser feita (como os grupos do app Lembretes). */
export const ROTINA_DAY_PARTS = ['MORNING', 'AFTERNOON', 'EVENING', 'ANYTIME'] as const;
export type RotinaDayPart = (typeof ROTINA_DAY_PARTS)[number];

/** Cores das listas (tokens `--rotina-<cor>`, claro e escuro). */
export const ROTINA_COLORS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'indigo', 'purple', 'pink', 'brown'] as const;
export type RotinaColor = (typeof ROTINA_COLORS)[number];

/** Ícones das listas (lucide, ícones de UI de linha). */
export const ROTINA_ICONS = ['home', 'sparkles', 'shirt', 'cart', 'utensils', 'leaf', 'heart', 'dumbbell', 'book', 'paw', 'car', 'list'] as const;
export type RotinaIcon = (typeof ROTINA_ICONS)[number];

export const ROTINA_MAX_LISTS = 30;
export const ROTINA_MAX_TASKS_PER_LIST = 60;
export const ROTINA_MAX_INTERVAL = 12;
export const ROTINA_MAX_STEPS = 15;

/** Regra de repetição de uma tarefa. */
export interface RotinaRule {
  frequency: RotinaFrequency;
  /** A cada N dias / semanas / meses (1 = todos). */
  interval: number;
  /** Semanal: dias da semana (0 = domingo … 6 = sábado). Vazio = flexível ("qualquer dia da semana"). */
  weekdays: number[];
  /** Mensal: dia do mês (1–31; num mês mais curto, o último dia). `null` = flexível ("qualquer dia do mês"). */
  monthDay: number | null;
  /** Âncora da repetição (dia em que a tarefa começa). */
  startDate: DateISO;
}

export interface RotinaTaskDef extends RotinaRule {
  id: string;
  listId: string;
  title: string;
  notes: string | null;
  dayPart: RotinaDayPart;
  minutes: number | null;
  paused: boolean;
  /** Passos da tarefa, na ordem (vazio = sem passos). */
  steps: { id: string; title: string }[];
}

export interface RotinaListDef {
  id: string;
  name: string;
  color: RotinaColor;
  icon: RotinaIcon;
}

/** Uma ocorrência de uma tarefa (num dia, numa semana ou num mês), pronta a mostrar com o check. */
export interface RotinaItem {
  taskId: string;
  /** Chave da ocorrência: o dia (fixas), o domingo (semanal flexível) ou o dia 1 (mensal flexível). */
  occurrence: DateISO;
  title: string;
  notes: string | null;
  listId: string;
  listName: string;
  color: RotinaColor;
  icon: RotinaIcon;
  dayPart: RotinaDayPart;
  minutes: number | null;
  frequency: RotinaFrequency;
  interval: number;
  weekdays: number[];
  monthDay: number | null;
  done: boolean;
  /** Passos com o estado nesta ocorrência. */
  steps: { id: string; title: string; done: boolean }[];
  /** Flexível (uma vez na semana / no mês)? */
  flexible: boolean;
  /** Flexível com dia escolhido dentro do período. */
  planned: DateISO | null;
}

export interface RotinaCount {
  done: number;
  total: number;
}
