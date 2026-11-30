import Dexie, { type EntityTable } from 'dexie';
import type { Item, ScoreFile, Session, SessionEntry } from '@practice-brain/core';

export type PracticeBrainDb = Dexie & {
  items: EntityTable<Item, 'id'>;
  sessions: EntityTable<Session, 'id'>;
  sessionEntries: EntityTable<SessionEntry, 'id'>;
  /** Score files (Guitar Pro / MusicXML): their bytes, linked to an item. */
  scoreFiles: EntityTable<ScoreFile, 'id'>;
};

export const DB_NAME = 'practice-brain';

/**
 * Opens the app's IndexedDB database. Four tables only, each one to one with a
 * future Postgres table (architecture rule 3).
 */
export function openDatabase(name: string = DB_NAME): PracticeBrainDb {
  const db = new Dexie(name) as PracticeBrainDb;
  db.version(1).stores({
    items: 'id, status, updatedAt',
    sessions: 'id, startedAt, updatedAt',
    sessionEntries: 'id, sessionId, itemId, updatedAt',
    scoreFiles: 'id, itemId, updatedAt',
  });
  return db;
}
