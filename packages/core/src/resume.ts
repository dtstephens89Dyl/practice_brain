import type { Session, SessionEntry, SessionStatus } from './model';
import type { SessionRepository } from './repository';

/** An in-progress session older than this is ended when the app opens. */
export const STALE_SESSION_HOURS = 12;

/** Index of the first entry with no outcome, in position order; the entry count if all are logged. */
export function firstUnloggedIndex(
  entries: readonly Pick<SessionEntry, 'position' | 'outcome'>[],
): number {
  const ordered = [...entries].sort((a, b) => a.position - b.position);
  const index = ordered.findIndex((e) => e.outcome === undefined);
  return index === -1 ? ordered.length : index;
}

/** How a session ends early: completed if anything was logged, else abandoned. */
export function endStatus(
  entries: readonly Pick<SessionEntry, 'outcome'>[],
): Extract<SessionStatus, 'completed' | 'abandoned'> {
  return entries.some((e) => e.outcome !== undefined) ? 'completed' : 'abandoned';
}

/** True for an in-progress session that started more than 12 hours before now. */
export function isStaleSession(session: Pick<Session, 'status' | 'startedAt'>, now: Date): boolean {
  if (session.status !== 'in-progress') return false;
  const started = new Date(session.startedAt).getTime();
  return now.getTime() - started > STALE_SESSION_HOURS * 60 * 60 * 1000;
}

/** Home's question for an interrupted session: "Pick up at item 4 of 7?" */
export function resumePrompt(index: number, count: number): string {
  return `Pick up at item ${Math.min(index + 1, count)} of ${count}?`;
}

export interface Resumable {
  session: Session;
  /** The first unlogged entry, where the session picks up. */
  index: number;
  count: number;
}

/** Ends a session the way "End session" does and returns its new status. */
export async function endSession(
  sessions: SessionRepository,
  sessionId: string,
  now: Date,
): Promise<Session> {
  const entries = await sessions.listEntries(sessionId);
  return sessions.update(sessionId, { status: endStatus(entries), endedAt: now.toISOString() });
}

/**
 * Run when the app opens: ends every stale in-progress session, and returns
 * the latest one that can still be picked up, if any.
 */
export async function findResumable(
  sessions: SessionRepository,
  now: Date,
): Promise<Resumable | undefined> {
  const open = (await sessions.list()).filter((s) => s.status === 'in-progress');
  let latest: Resumable | undefined;
  for (const session of open) {
    if (isStaleSession(session, now)) {
      await endSession(sessions, session.id, now);
      continue;
    }
    const entries = await sessions.listEntries(session.id);
    if (latest === undefined || session.startedAt >= latest.session.startedAt) {
      latest = { session, index: firstUnloggedIndex(entries), count: entries.length };
    }
  }
  return latest;
}
