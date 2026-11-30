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

/** PRG-7: the first milestones in hours; after the last, every 100 hours. */
export const FIRST_MILESTONES = [10, 25, 50, 100] as const;

/** The milestone in hours at or after `hours`: 10, 25, 50, 100, 200, 300, … */
export function nextMilestone(hours: number): number {
  for (const m of FIRST_MILESTONES) if (m >= hours) return m;
  return Math.ceil(hours / 100) * 100;
}

/**
 * The highest milestone (hours) passed going from `beforeSeconds` to
 * `afterSeconds` of practice, or undefined when none was. A session that
 * passes two reports only the higher, so each shows once.
 */
export function milestoneCrossed(beforeSeconds: number, afterSeconds: number): number | undefined {
  let crossed: number | undefined;
  // Above the old total and at or below the new one.
  for (let m = nextMilestone(0); m * 3600 <= afterSeconds; m = nextMilestone(m + 1)) {
    if (m * 3600 > beforeSeconds) crossed = m;
  }
  return crossed;
}

/** "100 hours practised." */
export function milestoneLine(hours: number): string {
  return `${hours} hours practised.`;
}
