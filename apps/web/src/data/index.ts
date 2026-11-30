/**
 * The storage layer. This folder is the only code that touches Dexie or
 * IndexedDB (lint enforces it); everything else uses the repository
 * interfaces from @practice-brain/core.
 */
import type { Repositories } from '@practice-brain/core';
import { openDatabase } from './db';
import { createDexieRepositories } from './dexie-repository';

/** The app's repositories, backed by IndexedDB, with the real clock and UUIDs. */
export function createAppRepositories(): Repositories {
  return createDexieRepositories(openDatabase(), {
    now: () => new Date(),
    newId: () => crypto.randomUUID(),
  });
}
