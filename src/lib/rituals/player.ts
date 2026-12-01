/** Partes puras do follow along dos rituais (N5). */

export interface PlayerHabit {
  id: string;
  durationSec: number | null;
}

/** Primeiro hábito por fazer (índice na lista); -1 se estão todos feitos. */
export function firstPendingHabit(habits: PlayerHabit[], done: ReadonlySet<string>): number {
  return habits.findIndex((h) => !done.has(h.id));
}

/** Tempo total dos timers (segundos), só dos hábitos por fazer. */
export function remainingRitualSec(habits: PlayerHabit[], done: ReadonlySet<string>): number {
  return habits.reduce((sum, h) => sum + (done.has(h.id) ? 0 : h.durationSec ?? 0), 0);
}

/** "m:ss" (ou "h:mm:ss" a partir de uma hora). */
export function formatClock(totalSec: number): string {
  const sec = Math.max(0, Math.ceil(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Segundos que faltam num timer a correr (`endsAt` em ms) ou parado (`pausedLeft`). */
export function timerLeft(t: { endsAt: number | null; pausedLeft: number }, now: number): number {
  return t.endsAt === null ? t.pausedLeft : Math.max(0, (t.endsAt - now) / 1000);
}

/** Nova ordem com o item `id` movido uma posição para cima (-1) ou para baixo (+1). Sem mudança nas pontas. */
export function moveId(ids: string[], id: string, dir: -1 | 1): string[] {
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i === -1 || j < 0 || j >= ids.length) return ids;
  const next = [...ids];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

/** A nova ordem tem de ser exactamente os mesmos hábitos (sem faltas, repetidos ou alheios). */
export function isSameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return set.size === a.length && new Set(b).size === b.length && b.every((x) => set.has(x));
}
