import type { Item } from './model';

const DAY_MS = 86_400_000;

/** Items unplayed for this many days or more are stale. */
export const STALE_DAYS = 14;

/** Whole days since the item was last played, or undefined if never played. */
export function daysSincePlayed(item: Pick<Item, 'lastPlayedAt'>, now: Date): number | undefined {
  if (item.lastPlayedAt === undefined) return undefined;
  return Math.max(0, Math.floor((now.getTime() - Date.parse(item.lastPlayedAt)) / DAY_MS));
}
