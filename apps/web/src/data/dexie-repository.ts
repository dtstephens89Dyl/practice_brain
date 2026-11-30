import {
  RecordNotFoundError,
  byCreatedAt,
  stampDelete,
  stampNew,
  stampRestore,
  stampUpdate,
  type BackupRepository,
  type Item,
  type ItemRepository,
  type ReadOptions,
  type RecordDeps,
  type RecordMeta,
  type Repositories,
  type ScoreFile,
  type ScoreFileRepository,
  type Session,
  type SessionEntry,
  type SessionRepository,
  type UUID,
} from '@practice-brain/core';
import type { Table } from 'dexie';
import type { PracticeBrainDb } from './db';

const visible = (r: RecordMeta, o?: ReadOptions): boolean =>
  o?.includeDeleted === true || r.deletedAt === undefined;

async function mustGet<T extends RecordMeta, I>(table: Table<T, UUID, I>, kind: string, id: UUID) {
  const r = await table.get(id);
  if (r === undefined) throw new RecordNotFoundError(kind, id);
  return r;
}

async function mustGetLive<T extends RecordMeta, I>(
  table: Table<T, UUID, I>,
  kind: string,
  id: UUID,
) {
  const r: T = await mustGet(table, kind, id);
  if (r.deletedAt !== undefined) throw new RecordNotFoundError(kind, id);
  return r;
}

async function listVisible<T extends RecordMeta, I>(table: Table<T, UUID, I>, o?: ReadOptions) {
  return (await table.toArray()).filter((r) => visible(r, o)).sort(byCreatedAt);
}

/** Repositories backed by IndexedDB through Dexie. */
export function createDexieRepositories(db: PracticeBrainDb, deps: RecordDeps): Repositories {
  const items: ItemRepository = {
    list: (o) => listVisible(db.items, o),
    async get(id, o) {
      const r = await db.items.get(id);
      return r !== undefined && visible(r, o) ? r : undefined;
    },
    async create(input) {
      const r = stampNew(input, deps);
      await db.items.add(r);
      return r;
    },
    update: (id, patch) =>
      db.transaction('rw', db.items, async () => {
        const r = stampUpdate<Item>(await mustGetLive(db.items, 'Item', id), patch, deps);
        await db.items.put(r);
        return r;
      }),
    delete: (id) =>
      db.transaction('rw', db.items, async () => {
        await db.items.put(stampDelete(await mustGet(db.items, 'Item', id), deps));
      }),
    restore: (id) =>
      db.transaction('rw', db.items, async () => {
        const r = stampRestore(await mustGet(db.items, 'Item', id), deps);
        await db.items.put(r);
        return r;
      }),
  };

  const sessions: SessionRepository = {
    list: (o) => listVisible(db.sessions, o),
    async get(id, o) {
      const r = await db.sessions.get(id);
      return r !== undefined && visible(r, o) ? r : undefined;
    },
    async create(input) {
      const r = stampNew(input, deps);
      await db.sessions.add(r);
      return r;
    },
    update: (id, patch) =>
      db.transaction('rw', db.sessions, async () => {
        const r = stampUpdate<Session>(await mustGetLive(db.sessions, 'Session', id), patch, deps);
        await db.sessions.put(r);
        return r;
      }),
    delete: (id) =>
      db.transaction('rw', db.sessions, async () => {
        await db.sessions.put(stampDelete(await mustGet(db.sessions, 'Session', id), deps));
      }),
    async createEntries(input) {
      const created = input.map((e) => stampNew(e, deps));
      await db.sessionEntries.bulkAdd(created);
      return created;
    },
    async listEntries(sessionId, o) {
      const rows = await db.sessionEntries.where('sessionId').equals(sessionId).toArray();
      return rows
        .filter((r) => visible(r, o))
        .sort((a, b) => a.position - b.position || byCreatedAt(a, b));
    },
    listAllEntries: (o) => listVisible(db.sessionEntries, o),
    updateEntry: (id, patch) =>
      db.transaction('rw', db.sessionEntries, async () => {
        const r = stampUpdate<SessionEntry>(
          await mustGetLive(db.sessionEntries, 'SessionEntry', id),
          patch,
          deps,
        );
        await db.sessionEntries.put(r);
        return r;
      }),
  };

  const scoreFiles: ScoreFileRepository = {
    async get(id, o) {
      const r = await db.scoreFiles.get(id);
      return r !== undefined && visible(r, o) ? r : undefined;
    },
    async create(input) {
      const r = stampNew(input, deps);
      await db.scoreFiles.add(r);
      return r;
    },
    delete: (id) =>
      db.transaction('rw', db.scoreFiles, async () => {
        const r: ScoreFile = await mustGet(db.scoreFiles, 'ScoreFile', id);
        if (r.deletedAt !== undefined) return;
        await db.scoreFiles.put({ ...stampDelete(r, deps), data: new Uint8Array() });
      }),
  };

  const all = async <T extends RecordMeta, I>(table: Table<T, UUID, I>) =>
    (await table.toArray()).sort(byCreatedAt);
  const backup: BackupRepository = {
    async exportAll() {
      return {
        items: await all(db.items),
        sessions: await all(db.sessions),
        sessionEntries: await all(db.sessionEntries),
        scoreFiles: await all(db.scoreFiles),
      };
    },
    replaceAll: (t) =>
      db.transaction('rw', [db.items, db.sessions, db.sessionEntries, db.scoreFiles], async () => {
        await Promise.all([
          db.items.clear(),
          db.sessions.clear(),
          db.sessionEntries.clear(),
          db.scoreFiles.clear(),
        ]);
        await db.items.bulkAdd(t.items);
        await db.sessions.bulkAdd(t.sessions);
        await db.sessionEntries.bulkAdd(t.sessionEntries);
        await db.scoreFiles.bulkAdd(t.scoreFiles);
      }),
  };

  return { items, sessions, scoreFiles, backup };
}
