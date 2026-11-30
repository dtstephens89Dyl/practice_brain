import type { Item, Session, SessionEntry, UUID } from './model';

/** Midnight local time on the Monday of `now`'s ISO week. */
export function weekStart(now: Date): Date {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - sinceMonday);
  return start;
}

/** Completed sessions that started in the current ISO week (Monday start, local time). */
export function sessionsThisWeek(
  sessions: readonly Pick<Session, 'status' | 'startedAt' | 'deletedAt'>[],
  now: Date,
): number {
  const from = weekStart(now).getTime();
  const to = new Date(from);
  to.setDate(to.getDate() + 7);
  return sessions.filter((s) => {
    if (s.status !== 'completed' || s.deletedAt !== undefined) return false;
    const t = new Date(s.startedAt).getTime();
    return t >= from && t < to.getTime();
  }).length;
}

/** Day labels for the week boxes, Monday first. */
export const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

/**
 * One flag per day of the current ISO week (Monday first, local time): true
 * when that day has at least one completed session.
 */
export function practisedDaysThisWeek(
  sessions: readonly Pick<Session, 'status' | 'startedAt' | 'deletedAt'>[],
  now: Date,
): boolean[] {
  const start = weekStart(now);
  const days = WEEK_DAYS.map(() => false);
  for (const s of sessions) {
    if (s.status !== 'completed' || s.deletedAt !== undefined) continue;
    const started = new Date(s.startedAt);
    const day = new Date(started.getFullYear(), started.getMonth(), started.getDate());
    const index = Math.round((day.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
    if (index >= 0 && index < 7) days[index] = true;
  }
  return days;
}

/** How many sessions at goal it takes before suggesting Learning → Known. */
export const READY_SESSIONS = 3;

/**
 * A Learning item with a target tempo whose last 3 logged entries (not
 * skipped), in 3 different sessions, all reached the target.
 */
export function isReadyToMarkKnown(
  item: Pick<Item, 'id' | 'status' | 'targetTempo'>,
  entries: readonly Pick<
    SessionEntry,
    'itemId' | 'sessionId' | 'outcome' | 'tempoEnd' | 'updatedAt' | 'deletedAt'
  >[],
): boolean {
  if (item.status !== 'learning' || item.targetTempo === undefined) return false;
  const target = item.targetTempo;
  const logged = entries
    .filter(
      (e) =>
        e.itemId === item.id &&
        e.deletedAt === undefined &&
        e.outcome !== undefined &&
        e.outcome !== 'skipped',
    )
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0))
    .slice(0, READY_SESSIONS);
  if (logged.length < READY_SESSIONS) return false;
  if (new Set<UUID>(logged.map((e) => e.sessionId)).size < READY_SESSIONS) return false;
  return logged.every((e) => e.tempoEnd !== undefined && e.tempoEnd >= target);
}
