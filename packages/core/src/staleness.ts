import type { Item } from './model';

const DAY_MS = 86_400_000;

/**
 * Whole days since the item was last played, or undefined if never played.
 * Used for the generator's weighted draw and the library's "days" column;
 * when an item comes back is set by its review date (GEN-8, review.ts).
 */
export function daysSincePlayed(item: Pick<Item, 'lastPlayedAt'>, now: Date): number | undefined {
  if (item.lastPlayedAt === undefined) return undefined;
  return Math.max(0, Math.floor((now.getTime() - Date.parse(item.lastPlayedAt)) / DAY_MS));
}
