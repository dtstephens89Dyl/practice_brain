/**
 * From-memory check (SES-11): items set to play from memory, and how many
 * were last played cleanly without peeking at the score.
 */
import type { Item, SessionEntry, UUID } from './model';

export const FROM_MEMORY_LABEL = 'From memory';

export interface FromMemoryCount {
  /** Items whose last played entry was Nailed or Done without a peek. */
  played: number;
  /** Live items set to play from memory. */
  total: number;
}

/**
 * Counts from-memory items, and those whose latest played entry (by
 * `updatedAt`, skips ignored) was Nailed or Done without a peek.
 */
export function fromMemoryCount(
  items: readonly Item[],
  entries: readonly SessionEntry[],
): FromMemoryCount {
  const memory = items.filter((i) => i.fromMemory === true && i.deletedAt === undefined);
  const ids = new Set<UUID>(memory.map((i) => i.id));
  const latest = new Map<UUID, SessionEntry>();
  for (const e of entries) {
    if (!ids.has(e.itemId) || e.deletedAt !== undefined) continue;
    if (e.outcome === undefined || e.outcome === 'skipped') continue;
    const prev = latest.get(e.itemId);
    if (prev === undefined || e.updatedAt > prev.updatedAt) latest.set(e.itemId, e);
  }
  let played = 0;
  for (const e of latest.values()) {
    if ((e.outcome === 'nailed' || e.outcome === 'done') && e.peeked !== true) played += 1;
  }
  return { played, total: memory.length };
}
