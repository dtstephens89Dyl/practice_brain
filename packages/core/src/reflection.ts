/**
 * The two-line wrap-up (SES-10): "What got better?" and "Next time, work on…".
 * Both optional, at most 80 characters, never graded.
 */
import type { Item, Session, SessionEntry } from './model';

export const REFLECTION_MAX_LENGTH = 80;

export const REFLECTION_PROMPTS = {
  better: 'What got better?',
  next: 'Next time, work on…',
} as const;

/** Trims an answer and caps it at 80 characters; undefined when empty. */
export function cleanAnswer(text: string): string | undefined {
  const t = text.trim().replace(/\s+/g, ' ').slice(0, REFLECTION_MAX_LENGTH);
  return t === '' ? undefined : t;
}

/** The item suggested for pinning the "Next time" answer: the last one logged Struggled. */
export function pinSuggestion(entries: readonly SessionEntry[]): SessionEntry['itemId'] | undefined {
  const struggled = [...entries]
    .filter((e) => e.outcome === 'struggled')
    .sort((a, b) => a.position - b.position);
  return struggled.at(-1)?.itemId;
}

/** Items played this session (logged, not skipped), in order, without repeats. */
export function playedItems(entries: readonly SessionEntry[], items: readonly Item[]): Item[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  const out: Item[] = [];
  for (const e of [...entries].sort((a, b) => a.position - b.position)) {
    const item = byId.get(e.itemId);
    if (e.outcome === undefined || e.outcome === 'skipped' || item === undefined) continue;
    if (item.deletedAt === undefined && !out.includes(item)) out.push(item);
  }
  return out;
}

/** The most recent session's "Next time" answer, for Home ("Last time: work on …"). */
export function lastNextTime(sessions: readonly Session[]): string | undefined {
  const latest = [...sessions]
    .filter((s) => s.deletedAt === undefined && s.status !== 'in-progress')
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  return latest?.reflection?.next;
}
