/**
 * Review dates that stretch (GEN-8): each item comes back when it's due,
 * sooner after Struggled and later after Nailed it.
 */
import type { Item, Outcome } from './model';

const DAY_MS = 86_400_000;

/** The longest an interval grows. */
export const MAX_INTERVAL_DAYS = 60;
/** The interval an item starts with before its first logged entry. */
export const START_INTERVAL_DAYS = { known: 7, learning: 2 } as const;

type ReviewFields = Pick<Item, 'status' | 'lastPlayedAt' | 'intervalDays' | 'dueAt'>;

/** The item's interval in days: stored, else 7 for Known and 2 for Learning. */
export function intervalOf(item: Pick<Item, 'status' | 'intervalDays'>): number {
  return item.intervalDays ?? START_INTERVAL_DAYS[item.status];
}

/** The interval after logging: Nailed doubles (max 60), Done keeps, Struggled 1, Skipped keeps. */
export function nextInterval(item: Pick<Item, 'status' | 'intervalDays'>, outcome: Outcome): number {
  const interval = intervalOf(item);
  if (outcome === 'nailed') return Math.min(MAX_INTERVAL_DAYS, interval * 2);
  if (outcome === 'struggled') return 1;
  return interval;
}

/** When the item is due, epoch ms: stored `dueAt`, else last played + interval; never played = now. */
export function dueTime(item: ReviewFields, now: Date): number {
  if (item.dueAt !== undefined) return Date.parse(item.dueAt);
  if (item.lastPlayedAt === undefined) return now.getTime();
  return Date.parse(item.lastPlayedAt) + intervalOf(item) * DAY_MS;
}

/** Due now or overdue. */
export function isDue(item: ReviewFields, now: Date): boolean {
  return dueTime(item, now) <= now.getTime();
}

/** How overdue, relative to the interval: days overdue ÷ interval (negative before it's due). */
export function overdueRatio(item: ReviewFields, now: Date): number {
  return (now.getTime() - dueTime(item, now)) / DAY_MS / intervalOf(item);
}

/** The new `dueAt` for a play at `playedAt` with the given interval. */
export function dueAfter(playedAt: Date, intervalDays: number): string {
  return new Date(playedAt.getTime() + intervalDays * DAY_MS).toISOString();
}

/** Whether the item was last played on the same calendar day as `now`. */
export function playedToday(item: Pick<Item, 'lastPlayedAt'>, now: Date): boolean {
  if (item.lastPlayedAt === undefined) return false;
  const played = new Date(item.lastPlayedAt);
  return (
    played.getFullYear() === now.getFullYear() &&
    played.getMonth() === now.getMonth() &&
    played.getDate() === now.getDate()
  );
}
