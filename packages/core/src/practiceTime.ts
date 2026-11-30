import type { SessionEntry } from './model';
import { weekStart } from './progress';

type TimedEntry = Pick<SessionEntry, 'outcome' | 'actualSeconds' | 'updatedAt' | 'deletedAt'>;

/**
 * PRG-6: seconds practised, the sum of `actualSeconds` (overtime included)
 * over entries logged with any outcome except Skipped. Breaks and unplayed
 * entries add nothing. With `from`, only entries logged at or after it count.
 */
export function practiceSeconds(entries: readonly TimedEntry[], from?: Date): number {
  let total = 0;
  for (const e of entries) {
    if (e.deletedAt !== undefined || e.outcome === undefined || e.outcome === 'skipped') continue;
    if (from !== undefined && Date.parse(e.updatedAt) < from.getTime()) continue;
    total += e.actualSeconds ?? 0;
  }
  return total;
}

/** Seconds practised in the current ISO week (Monday start, local time). */
export function practiceSecondsThisWeek(entries: readonly TimedEntry[], now: Date): number {
  return practiceSeconds(entries, weekStart(now));
}

/** "42 h 10 min", "2 h", or minutes only under an hour ("35 min"). */
export function practiceTimeLabel(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${minutes} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}
