import { describe, expect, it } from 'vitest';
import { createMemoryRepositories } from '../src/index';
import { newItem, newSession, testDeps } from './fixtures';

/*
 * Progress KPIs (PRG-1 to PRG-4) are computed from all sessions and entries,
 * and look item names up with includeDeleted. This pins down the data they
 * rely on: removing an item keeps its history. The PRG stories add KPI-level
 * checks on top.
 */
describe('history of removed items', () => {
  it('progress still counts entries for deleted items', async () => {
    const { items, sessions } = createMemoryRepositories(testDeps());
    const item = await items.create(newItem({ name: 'A Dorian' }));
    const session = await sessions.create(newSession({ status: 'completed' }));
    const [entry] = await sessions.createEntries([
      { sessionId: session.id, itemId: item.id, position: 0, plannedSeconds: 300 },
    ]);
    await sessions.updateEntry(entry?.id ?? '', { outcome: 'nailed', tempoStart: 96, tempoEnd: 100 });

    await items.delete(item.id);

    expect(await items.list()).toEqual([]);
    const entries = await sessions.listAllEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ itemId: item.id, outcome: 'nailed', tempoEnd: 100 });
    const names = new Map((await items.list({ includeDeleted: true })).map((i) => [i.id, i.name]));
    expect(names.get(item.id)).toBe('A Dorian');
    expect(await sessions.list()).toHaveLength(1);
  });
});
