import type { ISODate, RecordMeta, UUID } from './model';

/** Supplies "now". Injected so core never reads the clock itself. */
export type Clock = () => Date;
/** Supplies a new UUID v4. The web app passes `() => crypto.randomUUID()`. */
export type IdGenerator = () => UUID;

export interface RecordDeps {
  now: Clock;
  newId: IdGenerator;
}

/** Drops keys whose value is `undefined`, so cleared optional fields are absent, not stored. */
export function compact<T extends object>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined),
  ) as T;
}

/**
 * A timestamp for a write. It is always later than `previous`, so `updatedAt`
 * strictly increases even when two writes land in the same millisecond. That
 * keeps last-write-wins sync well defined later.
 */
export function nextTimestamp(now: Date, previous?: ISODate): ISODate {
  const t = now.getTime();
  if (previous === undefined) return new Date(t).toISOString();
  const prev = Date.parse(previous);
  return new Date(Math.max(t, prev + 1)).toISOString();
}

const META_KEYS: ReadonlySet<string> = new Set(['id', 'createdAt', 'updatedAt', 'deletedAt']);

/** A copy without the fields the repository owns (id and timestamps). */
function withoutMeta<T extends object>(value: T): Omit<T, keyof RecordMeta> {
  return Object.fromEntries(
    Object.entries(value).filter(([k]) => !META_KEYS.has(k)),
  ) as Omit<T, keyof RecordMeta>;
}

/** Builds a new record: fresh UUID, `createdAt` and `updatedAt` set to now. */
export function stampNew<T extends object>(input: T, deps: RecordDeps): T & RecordMeta {
  const at = nextTimestamp(deps.now());
  return compact({ ...(withoutMeta(input) as T), id: deps.newId(), createdAt: at, updatedAt: at });
}

/** Applies a patch: bumps `updatedAt`, never touches `id` or `createdAt`. */
export function stampUpdate<T extends RecordMeta>(
  record: T,
  patch: Partial<Omit<T, keyof RecordMeta>>,
  deps: RecordDeps,
): T {
  return compact({
    ...record,
    ...withoutMeta(patch),
    id: record.id,
    createdAt: record.createdAt,
    updatedAt: nextTimestamp(deps.now(), record.updatedAt),
  });
}

/** Soft delete: sets `deletedAt` and bumps `updatedAt`. The record stays stored. */
export function stampDelete<T extends RecordMeta>(record: T, deps: RecordDeps): T {
  if (record.deletedAt !== undefined) return record;
  const at = nextTimestamp(deps.now(), record.updatedAt);
  return { ...record, deletedAt: at, updatedAt: at };
}

/** Undoes a soft delete and bumps `updatedAt`. */
export function stampRestore<T extends RecordMeta>(record: T, deps: RecordDeps): T {
  if (record.deletedAt === undefined) return record;
  const restored: T = { ...record, updatedAt: nextTimestamp(deps.now(), record.updatedAt) };
  delete restored.deletedAt;
  return restored;
}

/** Stable order for lists: oldest first, then by id. */
export function byCreatedAt(a: RecordMeta, b: RecordMeta): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
