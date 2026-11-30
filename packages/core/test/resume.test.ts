import { describe, expect, it } from 'vitest';
import { createMemoryRepositories } from '../src/memory-repository';
import {
  endStatus,
  findResumable,
  firstUnloggedIndex,
  isStaleSession,
  resumePrompt,
} from '../src/resume';

function fixedClock(start: string) {
  let t = new Date(start).getTime();
  return () => new Date((t += 1));
}

let n = 0;
const ids = () => `id-${++n}`;

async function seed(startedAt: string, outcomes: ('done' | undefined)[]) {
  const repos = createMemoryRepositories({ now: fixedClock('2026-11-30T08:00:00Z'), newId: ids });
  const session = await repos.sessions.create({
    mode: 'practice',
    lengthMinutes: 30,
    seed: 1,
    status: 'in-progress',
    startedAt,
  });
  const entries = await repos.sessions.createEntries(
    outcomes.map((_, position) => ({
      sessionId: session.id,
      itemId: `item-${position}`,
      position,
      plannedSeconds: 300,
    })),
  );
  for (const [i, outcome] of outcomes.entries()) {
    const entry = entries[i];
    if (outcome !== undefined && entry !== undefined)
      await repos.sessions.updateEntry(entry.id, { outcome });
  }
  return { repos, session };
}

describe('resume an interrupted session', () => {
  it('finds the first unlogged entry', () => {
    expect(
      firstUnloggedIndex([
        { position: 2, outcome: undefined },
        { position: 0, outcome: 'done' },
        { position: 1, outcome: 'skipped' },
        { position: 3, outcome: undefined },
      ]),
    ).toBe(2);
    expect(firstUnloggedIndex([{ position: 0, outcome: 'done' }])).toBe(1);
    expect(firstUnloggedIndex([])).toBe(0);
  });

  it('stale in-progress sessions are ended after 12 hours', async () => {
    const now = new Date('2026-11-30T21:00:01Z');
    expect(isStaleSession({ status: 'in-progress', startedAt: '2026-11-30T09:00:00Z' }, now)).toBe(
      true,
    );
    expect(isStaleSession({ status: 'in-progress', startedAt: '2026-11-30T09:00:01Z' }, now)).toBe(
      false,
    );
    expect(isStaleSession({ status: 'completed', startedAt: '2026-11-29T09:00:00Z' }, now)).toBe(
      false,
    );

    const played = await seed('2026-11-30T08:00:00Z', ['done', undefined]);
    expect(await findResumable(played.repos.sessions, now)).toBeUndefined();
    const ended = await played.repos.sessions.get(played.session.id);
    expect(ended?.status).toBe('completed');
    expect(ended?.endedAt).toBe(now.toISOString());

    const untouched = await seed('2026-11-30T08:00:00Z', [undefined, undefined]);
    await findResumable(untouched.repos.sessions, now);
    expect((await untouched.repos.sessions.get(untouched.session.id))?.status).toBe('abandoned');
  });

  it('offers the latest recent session at its first unlogged item', async () => {
    const { repos, session } = await seed('2026-11-30T19:00:00Z', [
      'done',
      'done',
      'done',
      undefined,
    ]);
    const found = await findResumable(repos.sessions, new Date('2026-11-30T20:00:00Z'));
    expect(found?.session.id).toBe(session.id);
    expect(found && resumePrompt(found.index, found.count)).toBe('Pick up at item 4 of 4?');
  });

  it('ends early as completed only when something was logged', () => {
    expect(endStatus([{ outcome: undefined }, { outcome: 'skipped' }])).toBe('completed');
    expect(endStatus([{ outcome: undefined }])).toBe('abandoned');
  });
});
