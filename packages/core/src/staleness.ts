import type { Item } from './model';

const DAY_MS = 86_400_000;

/** Items unplayed for this many days or more are stale. */
export const STALE_DAYS = 14;

/** Whole days since the item was last played, or undefined if never played. */
export function daysSincePlayed(item: Pick<Item, 'lastPlayedAt'>, now: Date): number | undefined {
  if (item.lastPlayedAt === undefined) return undefined;
  return Math.max(0, Math.floor((now.getTime() - Date.parse(item.lastPlayedAt)) / DAY_MS));
}

/** Never-played items count as this many days for staleness and weighting. */
export const NEVER_PLAYED_DAYS = 30;

/** Days used to rank staleness: days since played, or 30 if never played. */
export function stalenessDays(item: Pick<Item, 'lastPlayedAt'>, now: Date): number {
  return daysSincePlayed(item, now) ?? NEVER_PLAYED_DAYS;
}

/** Stale from 14 days unplayed. Never-played items count as 30 days, so they are stale. */
export function isStale(item: Pick<Item, 'lastPlayedAt'>, now: Date): boolean {
  return stalenessDays(item, now) >= STALE_DAYS;
}
