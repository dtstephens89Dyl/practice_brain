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
      'ITEM_MESSAGES',
      'ITEM_STATUSES',
      'ITEM_TYPES',
      'LEARNING_PERCENT',
      'MAX_TEMPO',
      'MAX_WEIGHT_DAYS',
      'MIN_TEMPO',
      'MODE_LABELS',
      'NAILED_STEP_BPM',
      'NEVER_PLAYED_DAYS',
      'NOTE_MAX_LENGTH',
      'OVERTIME_AFTER_MS',
      'RecordNotFoundError',
      'SESSION_LENGTHS',
      'SESSION_MODES',
      'STALE_DAYS',
      'STALE_SESSION_HOURS',
      'START_TEMPO',
      'STRUGGLED_MULTIPLIER',
      'TEMPO_STEP',
      'actualSeconds',
      'applyOutcome',
      'atGoal',
      'browseLibrary',
      'byCreatedAt',
      'cleanList',
      'compact',
      'createMemoryRepositories',
      'createRng',
      'daysSincePlayed',
      'elapsedMs',
      'endSession',
      'endStatus',
      'fillSplit',
      'findResumable',
      'firstUnloggedIndex',
      'generateSession',
      'hasErrors',
      'initialSessionState',
      'isStale',
      'isStaleSession',
      'itemWeight',
      'latestOutcomes',
      'nailedSuggestion',
      'nextTimestamp',
      'normalizeItem',
      'nudgeTempo',
      'otherStatus',
      'outcomePatch',
      'remainingMs',
      'resumePrompt',
      'sessionReducer',
      'shortfallMessage',
      'shuffle',
      'slotCount',
      'splitSlots',
      'stalenessDays',
      'stampDelete',
      'stampNew',
      'stampRestore',
      'stampUpdate',
      'statusPatch',
      'timerReading',
      'validateItem',
    ]);
    expect(core.APP_NAME).toBe('Practice Brain');
  });
});
