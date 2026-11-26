/**
 * Secções do diário e dos planners que o modo guiado pode pedir (F18). Puro.
 * Na Fase 19 (Jornada) `unlocked` passa a dizer o que a pessoa já desbloqueou; aqui é sempre tudo.
 */
export type SectionKey =
  | 'reading' | 'nightReading' | 'intention' | 'morningBanish' | 'morningRitual' | 'sleep' | 'wakeMood'
  | 'body' | 'nightBanish' | 'nightRitual' | 'gratitude' | 'mood' | 'reflection' | 'summary'
  | 'weekIntention' | 'weekDays' | 'weekProjects' | 'weekReflection'
  | 'monthIntention' | 'monthMoon' | 'monthProjects' | 'monthReflection'
  | 'yearWord' | 'yearIntention' | 'yearProjects' | 'yearReflection';

export interface SectionContext {
  hasWellbeingConsent: boolean;
  /** Fase 19; undefined = tudo desbloqueado. */
  unlocked?: Set<SectionKey>;
  /** A leitura do dia ficou para a noite (escolha do dia): o fecho do dia começa por ela. */
  readingAtNight?: boolean;
}

/**
 * Secções guardadas mas escondidas de toda a gente (os textos já gravados ficam): as intenções por área da Semana
 * (a intenção da semana passou a ser o brainstorm, e o plano faz-se dia a dia). Tirar daqui para voltar a mostrar.
 */
export const HIDDEN_SECTIONS: SectionKey[] = ['weekProjects'];

/** Dados de bem-estar (Fase 9): só com consentimento. */
const WELLBEING: SectionKey[] = ['sleep', 'wakeMood', 'mood'];

export function isSectionAvailable(key: SectionKey, ctx: SectionContext): boolean {
  if (HIDDEN_SECTIONS.includes(key)) return false;
  if (WELLBEING.includes(key) && !ctx.hasWellbeingConsent) return false;
  // Intenção dia a dia no plano da semana: vai com a intenção da semana.
  if (key === 'weekDays') return !ctx.unlocked || ctx.unlocked.has('weekIntention');
  if (key === 'nightReading' && !ctx.readingAtNight) return false;
  if (ctx.unlocked && !ctx.unlocked.has(key)) return false;
  return true;
}
