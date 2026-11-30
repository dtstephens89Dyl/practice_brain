/**
 * Repository interfaces. Screens and hooks use these, never storage directly.
 * The web app implements them with Dexie (apps/web/src/data/); a Supabase
 * version later is another implementation of the same interfaces.
 *
 * Rules every implementation follows (checked by the contract suite in
 * apps/web/src/data/contract.ts):
 * - create assigns a UUID `id` and sets `createdAt` and `updatedAt` to now;
 * - every write bumps `updatedAt` and never changes `createdAt`;
 * - delete is soft: `deletedAt` is set, the record stays stored, and reads
 *   hide it unless `includeDeleted` is passed;
 * - lists come back oldest first; session entries come back in position order.
 */
import type { BackupTables } from './backup';
import type {
  Item,
  ItemPatch,
  NewItem,
  NewScoreFile,
  NewSession,
  NewSessionEntry,
  ScoreFile,
  Session,
  SessionEntry,
  SessionEntryPatch,
  SessionPatch,
  UUID,
} from './model';

export interface ReadOptions {
  /** Also return soft-deleted records (for history and KPIs). Default false. */
  includeDeleted?: boolean;
}

export interface ItemRepository {
  list(options?: ReadOptions): Promise<Item[]>;
  get(id: UUID, options?: ReadOptions): Promise<Item | undefined>;
  create(input: NewItem): Promise<Item>;
  /** Throws if the item does not exist or is deleted. */
  update(id: UUID, patch: ItemPatch): Promise<Item>;
  /** Soft delete. Does nothing if already deleted; throws if missing. */
  delete(id: UUID): Promise<void>;
  /** Undoes a soft delete (the Undo toast). Throws if missing. */
  restore(id: UUID): Promise<Item>;
}

export interface SessionRepository {
  /** Sessions, oldest first. */
  list(options?: ReadOptions): Promise<Session[]>;
  get(id: UUID, options?: ReadOptions): Promise<Session | undefined>;
  create(input: NewSession): Promise<Session>;
  update(id: UUID, patch: SessionPatch): Promise<Session>;
  delete(id: UUID): Promise<void>;

  /** Saves planned entries for a session in one write. */
  createEntries(entries: NewSessionEntry[]): Promise<SessionEntry[]>;
  /** A session's entries in position order. */
  listEntries(sessionId: UUID, options?: ReadOptions): Promise<SessionEntry[]>;
  /** Every entry across sessions, oldest first (for progress KPIs). */
  listAllEntries(options?: ReadOptions): Promise<SessionEntry[]>;
  updateEntry(id: UUID, patch: SessionEntryPatch): Promise<SessionEntry>;
}

export interface ScoreFileRepository {
  get(id: UUID, options?: ReadOptions): Promise<ScoreFile | undefined>;
  create(input: NewScoreFile): Promise<ScoreFile>;
  /** Soft delete that also drops the bytes, so the file itself is gone. */
  delete(id: UUID): Promise<void>;
}

/** Whole-library export and import (FND-6). Records keep their ids and timestamps. */
export interface BackupRepository {
  /** Every record in all four tables, soft-deleted ones included. */
  exportAll(): Promise<BackupTables>;
  /** Replaces all stored data with these records, in one write. */
  replaceAll(tables: BackupTables): Promise<void>;
}

export interface Repositories {
  items: ItemRepository;
  sessions: SessionRepository;
  scoreFiles: ScoreFileRepository;
  backup: BackupRepository;
}

export class RecordNotFoundError extends Error {
  constructor(kind: string, id: UUID) {
    super(`${kind} ${id} not found`);
    this.name = 'RecordNotFoundError';
  }
}
