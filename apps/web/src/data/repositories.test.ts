import 'fake-indexeddb/auto';
import { createMemoryRepositories, type RecordDeps } from '@practice-brain/core';
import { describe, expect, it } from 'vitest';
import { openDatabase } from './db';
import { createDexieRepositories } from './dexie-repository';
import { contract, runContract } from './repository-contract';

/** Real UUIDs and a clock that moves on one second per call. */
function deps(): RecordDeps {
  let t = Date.parse('2026-11-30T09:00:00.000Z');
  return {
    now: () => new Date((t += 1000)),
    newId: () => crypto.randomUUID(),
  };
}

let dbCount = 0;
const freshDb = () => openDatabase(`practice-brain-test-${++dbCount}`);

describe('repositories', () => {
  it('in-memory and Dexie repositories pass the same contract suite', async () => {
    await runContract('in-memory', async () => createMemoryRepositories(deps()));
    await runContract('Dexie', async () => createDexieRepositories(freshDb(), deps()));
  });

  it('score ref round-trips through the repository', async () => {
    const check = contract['score ref round-trips through the repository'];
    expect(check).toBeDefined();
    await check?.(async () => createMemoryRepositories(deps()));
    await check?.(async () => createDexieRepositories(freshDb(), deps()));
  });

  it('opens with exactly the tables items, sessions, sessionEntries and scoreFiles', async () => {
    const db = freshDb();
    await db.open();
    expect(db.tables.map((t) => t.name).sort()).toEqual([
      'items',
      'scoreFiles',
      'sessionEntries',
      'sessions',
    ]);
    db.close();
  });

  it('a deleted item stays in IndexedDB', async () => {
    const db = freshDb();
    const { items } = createDexieRepositories(db, deps());
    const item = await items.create({
      name: 'Old etude',
      type: 'exercise',
      status: 'known',
      keys: [],
      tags: [],
    });
    await items.delete(item.id);

    const raw = await db.items.get(item.id);
    expect(raw?.name).toBe('Old etude');
    expect(raw?.deletedAt).toBeDefined();
    expect(await items.list()).toEqual([]);
  });
});
