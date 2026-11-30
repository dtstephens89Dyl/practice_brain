import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as core from '../src/index';

const coreDir = fileURLToPath(new URL('..', import.meta.url));

describe('core public API', () => {
  it('core package builds and exports its public API', () => {
    // Builds: the strict compile of src (no DOM lib) must succeed.
    execFileSync('npx', ['tsc', '-p', 'tsconfig.json'], { cwd: coreDir, stdio: 'pipe' });

    // Exports: the public surface is exactly what we expect. Add new exports here.
    expect(Object.keys(core).sort()).toEqual([
      'APP_NAME',
      'DEFAULT_SLOT_MINUTES',
      'ITEM_STATUSES',
      'ITEM_TYPES',
      'LEARNING_PERCENT',
      'RecordNotFoundError',
      'SESSION_LENGTHS',
      'SESSION_MODES',
      'byCreatedAt',
      'compact',
      'createMemoryRepositories',
      'createRng',
      'generateSession',
      'nextTimestamp',
      'shuffle',
      'slotCount',
      'splitSlots',
      'stampDelete',
      'stampNew',
      'stampRestore',
      'stampUpdate',
    ]);
    expect(core.APP_NAME).toBe('Practice Brain');
  });
});
