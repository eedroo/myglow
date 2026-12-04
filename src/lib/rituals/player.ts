/** Partes puras dos hábitos dos rituais (N5): relógio e ordem. */

/** "m:ss" (ou "h:mm:ss" a partir de uma hora). */
export function formatClock(totalSec: number): string {
  const sec = Math.max(0, Math.ceil(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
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
