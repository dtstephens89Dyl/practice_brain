import type { Item, Session, SessionEntry, UUID } from './model';
import { isDue } from './review';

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

/** Home's tempo-gain tile looks back this many days. */
export const TEMPO_PERIOD_DAYS = 30;
/** Sparklines show this many sessions. */
export const SPARKLINE_SESSIONS = 10;

const DAY_MS = 24 * 60 * 60 * 1000;

type LoggedEntry = Pick<
  SessionEntry,
  'itemId' | 'sessionId' | 'outcome' | 'tempoStart' | 'tempoEnd' | 'updatedAt' | 'deletedAt'
>;

/** An item's played entries (logged, not skipped), oldest first by `updatedAt`. */
function playedEntries<E extends LoggedEntry>(entries: readonly E[], itemId: UUID): E[] {
  return entries
    .filter(
      (e) =>
        e.itemId === itemId &&
        e.deletedAt === undefined &&
        e.outcome !== undefined &&
        e.outcome !== 'skipped',
    )
    .sort((a, b) => (a.updatedAt < b.updatedAt ? -1 : a.updatedAt > b.updatedAt ? 1 : 0));
}

/**
 * Tempo gain for one item over a period: the last `tempoEnd` in the period
 * minus the first `tempoStart` in it. Skipped entries are ignored. Undefined
 * when the period has no entry with both tempos.
 */
export function tempoGain(
  entries: readonly LoggedEntry[],
  itemId: UUID,
  from: Date,
  to: Date,
): number | undefined {
  const inPeriod = playedEntries(entries, itemId).filter((e) => {
    const t = Date.parse(e.updatedAt);
    return t >= from.getTime() && t <= to.getTime();
  });
  const first = inPeriod.find((e) => e.tempoStart !== undefined);
  const last = [...inPeriod].reverse().find((e) => e.tempoEnd !== undefined);
  if (first?.tempoStart === undefined || last?.tempoEnd === undefined) return undefined;
  return last.tempoEnd - first.tempoStart;
}

/** Total bpm gained on Learning items over the last `days` days. */
export function totalTempoGain(
  items: readonly Pick<Item, 'id' | 'status' | 'deletedAt'>[],
  entries: readonly LoggedEntry[],
  now: Date,
  days = TEMPO_PERIOD_DAYS,
): number {
  const from = new Date(now.getTime() - days * DAY_MS);
  return items
    .filter((i) => i.status === 'learning' && i.deletedAt === undefined)
    .reduce((sum, i) => sum + (tempoGain(entries, i.id, from, now) ?? 0), 0);
}

/** "▲ +12", "▼ −4" or "0": the sign is always shown with the triangle. */
export function gainLabel(bpm: number): string {
  if (bpm > 0) return `▲ +${bpm}`;
  if (bpm < 0) return `▼ −${Math.abs(bpm)}`;
  return '0';
}

export interface TempoPoint {
  tempo: number;
  /** When the entry was logged (ISO). */
  at: string;
  sessionId: UUID;
}

/** `tempoEnd` for an item's last 10 sessions, oldest first: the sparkline's points. */
export function tempoHistory(
  entries: readonly LoggedEntry[],
  itemId: UUID,
  limit = SPARKLINE_SESSIONS,
): TempoPoint[] {
  const bySession = new Map<UUID, TempoPoint>();
  for (const e of playedEntries(entries, itemId)) {
    if (e.tempoEnd === undefined) continue;
    // Later entries replace earlier ones from the same session, keeping order by last play.
    bySession.delete(e.sessionId);
    bySession.set(e.sessionId, { tempo: e.tempoEnd, at: e.updatedAt, sessionId: e.sessionId });
  }
  return [...bySession.values()].slice(-limit);
}

/** Items moved to Known in the last `days` days (status known, statusChangedAt in the period). */
export function knownMoves(
  items: readonly Pick<Item, 'status' | 'statusChangedAt' | 'deletedAt'>[],
  now: Date,
  days = TEMPO_PERIOD_DAYS,
): number {
  const from = now.getTime() - days * DAY_MS;
  return items.filter((i) => {
    if (i.status !== 'known' || i.deletedAt !== undefined || i.statusChangedAt === undefined)
      return false;
    const t = Date.parse(i.statusChangedAt);
    return t >= from && t <= now.getTime();
  }).length;
}

/** Library items ready to mark Known, in library order. */
export function readyToMarkKnown<
  I extends Pick<Item, 'id' | 'status' | 'targetTempo' | 'deletedAt'>,
>(items: readonly I[], entries: Parameters<typeof isReadyToMarkKnown>[1]): I[] {
  return items.filter((i) => i.deletedAt === undefined && isReadyToMarkKnown(i, entries));
}

/** The prompt shown beside a ready item (design bible voice). */
export const READY_PROMPT = 'Ready to mark Known? 3 sessions at goal.';

export interface LibraryBalance {
  known: number;
  learning: number;
  /** Items due now or overdue (GEN-8). */
  due: number;
}

/** Counts of Known, Learning and due items in the library (deleted items left out). */
export function libraryBalance(
  items: readonly Pick<Item, 'status' | 'lastPlayedAt' | 'deletedAt' | 'intervalDays' | 'dueAt'>[],
  now: Date,
): LibraryBalance {
  const live = items.filter((i) => i.deletedAt === undefined);
  return {
    known: live.filter((i) => i.status === 'known').length,
    learning: live.filter((i) => i.status === 'learning').length,
    due: live.filter((i) => isDue(i, now)).length,
  };
}
