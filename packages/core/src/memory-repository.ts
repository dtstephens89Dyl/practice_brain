/**
 * In-memory repositories, behind the same interfaces as the Dexie ones. Used
 * by tests (and usable by a future Expo app's tests). Pure: the clock and id
 * generator are injected.
 */
import type { Item, RecordMeta, ScoreFile, Session, SessionEntry, UUID } from './model';
import {
  byCreatedAt,
  stampDelete,
  stampNew,
  stampRestore,
  stampUpdate,
  type RecordDeps,
} from './records';
import {
  RecordNotFoundError,
  type BackupRepository,
  type ItemRepository,
  type ReadOptions,
  type Repositories,
  type ScoreFileRepository,
  type SessionRepository,
} from './repository';

const visible = (r: RecordMeta, o?: ReadOptions): boolean =>
  o?.includeDeleted === true || r.deletedAt === undefined;

function mustGet<T extends RecordMeta>(table: Map<UUID, T>, kind: string, id: UUID): T {
  const r = table.get(id);
  if (r === undefined) throw new RecordNotFoundError(kind, id);
  return r;
}

function mustGetLive<T extends RecordMeta>(table: Map<UUID, T>, kind: string, id: UUID): T {
  const r = mustGet(table, kind, id);
  if (r.deletedAt !== undefined) throw new RecordNotFoundError(kind, id);
  return r;
}

/** Deep-copies a plain record so callers cannot mutate stored state. */
function clone<T>(r: T): T {
  if (r instanceof Uint8Array) return r.slice() as T;
  if (Array.isArray(r)) return r.map(clone) as T;
  if (r !== null && typeof r === 'object') {
    return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, clone(v)])) as T;
  }
  return r;
}

export function createMemoryRepositories(deps: RecordDeps): Repositories {
  const items = new Map<UUID, Item>();
  const sessions = new Map<UUID, Session>();
  const entries = new Map<UUID, SessionEntry>();
  const files = new Map<UUID, ScoreFile>();

  const itemRepo: ItemRepository = {
    async list(o) {
      return [...items.values()]
        .filter((r) => visible(r, o))
        .sort(byCreatedAt)
        .map(clone);
    },
    async get(id, o) {
      const r = items.get(id);
      return r !== undefined && visible(r, o) ? clone(r) : undefined;
    },
    async create(input) {
      const r = stampNew(clone(input), deps);
      items.set(r.id, r);
      return clone(r);
    },
    async update(id, patch) {
      const r = stampUpdate<Item>(mustGetLive(items, 'Item', id), clone(patch), deps);
      items.set(id, r);
      return clone(r);
    },
    async delete(id) {
      items.set(id, stampDelete(mustGet(items, 'Item', id), deps));
    },
    async restore(id) {
      const r = stampRestore(mustGet(items, 'Item', id), deps);
      items.set(id, r);
      return clone(r);
    },
  };

  const sessionRepo: SessionRepository = {
    async list(o) {
      return [...sessions.values()]
        .filter((r) => visible(r, o))
        .sort(byCreatedAt)
        .map(clone);
    },
    async get(id, o) {
      const r = sessions.get(id);
      return r !== undefined && visible(r, o) ? clone(r) : undefined;
    },
    async create(input) {
      const r = stampNew(clone(input), deps);
      sessions.set(r.id, r);
      return clone(r);
    },
    async update(id, patch) {
      const r = stampUpdate<Session>(mustGetLive(sessions, 'Session', id), clone(patch), deps);
      sessions.set(id, r);
      return clone(r);
    },
    async delete(id) {
      sessions.set(id, stampDelete(mustGet(sessions, 'Session', id), deps));
    },
    async createEntries(input) {
      const created = input.map((e) => stampNew(clone(e), deps));
      for (const r of created) entries.set(r.id, r);
      return created.map(clone);
    },
    async listEntries(sessionId, o) {
      return [...entries.values()]
        .filter((r) => r.sessionId === sessionId && visible(r, o))
        .sort((a, b) => a.position - b.position || byCreatedAt(a, b))
        .map(clone);
    },
    async listAllEntries(o) {
      return [...entries.values()]
        .filter((r) => visible(r, o))
        .sort(byCreatedAt)
        .map(clone);
    },
    async updateEntry(id, patch) {
      const r = stampUpdate<SessionEntry>(
        mustGetLive(entries, 'SessionEntry', id),
        clone(patch),
        deps,
      );
      entries.set(id, r);
      return clone(r);
    },
  };

  const scoreFileRepo: ScoreFileRepository = {
    async get(id, o) {
      const r = files.get(id);
      return r !== undefined && visible(r, o) ? clone(r) : undefined;
    },
    async create(input) {
      const r = stampNew(clone(input), deps);
      files.set(r.id, r);
      return clone(r);
    },
    async delete(id) {
      const r = files.get(id);
      if (r === undefined) throw new RecordNotFoundError('ScoreFile', id);
      if (r.deletedAt !== undefined) return;
      files.set(id, { ...stampDelete(r, deps), data: new Uint8Array() });
    },
  };

  const all = <T extends RecordMeta>(table: Map<UUID, T>) =>
    [...table.values()].sort(byCreatedAt).map(clone);
  function refill<T extends RecordMeta>(table: Map<UUID, T>, rows: T[]) {
    table.clear();
    for (const r of rows) table.set(r.id, clone(r));
  }
  const backupRepo: BackupRepository = {
    async exportAll() {
      return {
        items: all(items),
        sessions: all(sessions),
        sessionEntries: all(entries),
        scoreFiles: all(files),
      };
    },
    async replaceAll(t) {
      refill(items, t.items);
      refill(sessions, t.sessions);
      refill(entries, t.sessionEntries);
      refill(files, t.scoreFiles);
    },
  };

  return { items: itemRepo, sessions: sessionRepo, scoreFiles: scoreFileRepo, backup: backupRepo };
}
