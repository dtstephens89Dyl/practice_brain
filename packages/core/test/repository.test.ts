import { describe, expect, it } from 'vitest';
import { RecordNotFoundError, createMemoryRepositories, nextTimestamp } from '../src/index';
import { newItem, newSession, steppingClock, testDeps } from './fixtures';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('repository records', () => {
  it('create assigns a uuid and timestamps', async () => {
    const clock = steppingClock('2026-11-30T09:00:00.000Z');
    const { items } = createMemoryRepositories(testDeps(clock));

    const item = await items.create(newItem());

    expect(item.id).toMatch(UUID_V4);
    expect(item.createdAt).toBe('2026-11-30T09:00:00.000Z');
    expect(item.updatedAt).toBe(item.createdAt);
    expect(item.deletedAt).toBeUndefined();
    expect(item.name).toBe('A Dorian, position 5');
  });

  it('update bumps updatedAt but keeps createdAt', async () => {
    const { items } = createMemoryRepositories(testDeps());
    const created = await items.create(newItem());

    const updated = await items.update(created.id, { tempo: 100 });

    expect(updated.tempo).toBe(100);
    expect(updated.id).toBe(created.id);
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.updatedAt > created.updatedAt).toBe(true);
    expect(await items.get(created.id)).toEqual(updated);
  });

  it('delete is soft and hides the record from list', async () => {
    const { items } = createMemoryRepositories(testDeps());
    const keep = await items.create(newItem({ name: 'Blues lick 1' }));
    const gone = await items.create(newItem({ name: 'Old etude' }));

    await items.delete(gone.id);

    expect((await items.list()).map((i) => i.id)).toEqual([keep.id]);
    expect(await items.get(gone.id)).toBeUndefined();
    const stored = await items.get(gone.id, { includeDeleted: true });
    expect(stored?.deletedAt).toBeDefined();
    expect(stored?.updatedAt).toBe(stored?.deletedAt);
    expect((await items.list({ includeDeleted: true })).map((i) => i.id)).toEqual([
      keep.id,
      gone.id,
    ]);
  });

  it('session entries are listed by session in position order', async () => {
    const { items, sessions } = createMemoryRepositories(testDeps());
    const a = await items.create(newItem({ name: 'A' }));
    const b = await items.create(newItem({ name: 'B' }));
    const s1 = await sessions.create(newSession());
    const s2 = await sessions.create(newSession({ seed: 7 }));

    await sessions.createEntries([
      { sessionId: s1.id, itemId: b.id, position: 2, plannedSeconds: 300 },
      { sessionId: s2.id, itemId: a.id, position: 0, plannedSeconds: 300 },
      { sessionId: s1.id, itemId: a.id, position: 0, plannedSeconds: 300 },
      { sessionId: s1.id, itemId: b.id, position: 1, plannedSeconds: 300 },
    ]);

    const listed = await sessions.listEntries(s1.id);
    expect(listed.map((e) => [e.sessionId, e.position])).toEqual([
      [s1.id, 0],
      [s1.id, 1],
      [s1.id, 2],
    ]);
    expect((await sessions.listEntries(s2.id)).map((e) => e.itemId)).toEqual([a.id]);
  });

  it('restore undoes a soft delete', async () => {
    const { items } = createMemoryRepositories(testDeps());
    const item = await items.create(newItem());
    await items.delete(item.id);

    const restored = await items.restore(item.id);

    expect(restored.deletedAt).toBeUndefined();
    expect((await items.list()).map((i) => i.id)).toEqual([item.id]);
  });

  it('update of a missing or deleted record throws', async () => {
    const { items } = createMemoryRepositories(testDeps());
    const item = await items.create(newItem());
    await items.delete(item.id);

    await expect(items.update(item.id, { tempo: 1 })).rejects.toBeInstanceOf(RecordNotFoundError);
    await expect(items.update('nope', { tempo: 1 })).rejects.toBeInstanceOf(RecordNotFoundError);
  });

  it('returned records are copies', async () => {
    const { items } = createMemoryRepositories(testDeps());
    const item = await items.create(newItem());
    item.keys.push('E');
    expect((await items.get(item.id))?.keys).toEqual(['A', 'D']);
  });

  it('updatedAt strictly increases even within one millisecond', () => {
    const now = new Date('2026-11-30T09:00:00.000Z');
    expect(nextTimestamp(now, '2026-11-30T09:00:00.000Z')).toBe('2026-11-30T09:00:00.001Z');
    expect(nextTimestamp(now, '2026-11-30T08:00:00.000Z')).toBe('2026-11-30T09:00:00.000Z');
  });
});
