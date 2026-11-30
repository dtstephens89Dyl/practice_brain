import { describe, expect, it } from 'vitest';
import type { Item, SessionEntry } from '../src/model';
import { isReadyToMarkKnown, knownMoves, readyToMarkKnown } from '../src/progress';

const NOW = new Date('2026-11-30T12:00:00Z');
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

const dorian = { id: 'dorian', status: 'learning' as const, targetTempo: 120 };

let seq = 0;
function entry(sessionId: string, tempoEnd: number, over: Partial<SessionEntry> = {}) {
  seq += 1;
  return {
    itemId: 'dorian',
    sessionId,
    outcome: 'done' as const,
    tempoEnd,
    updatedAt: daysAgo(30 - seq),
    ...over,
  };
}

describe('Learning to Known', () => {
  it('ready to mark known needs nailed at goal in three sessions', () => {
    const nailed = (sessionId: string, tempoEnd: number) =>
      entry(sessionId, tempoEnd, { outcome: 'nailed' });
    const entries = [nailed('s1', 120), nailed('s2', 124), entry('s3', 128)];
    // Done at goal isn't clean.
    expect(isReadyToMarkKnown(dorian, entries)).toBe(false);
    // Nailed below goal doesn't count.
    expect(isReadyToMarkKnown(dorian, [...entries, nailed('s4', 116)])).toBe(false);
    // Two nailed reps in one session count once.
    expect(isReadyToMarkKnown(dorian, [...entries, nailed('s2', 128)])).toBe(false);
    // A later struggle doesn't undo the clean reps.
    const ready = [...entries, nailed('s5', 120), entry('s6', 100, { outcome: 'struggled' })];
    expect(isReadyToMarkKnown(dorian, ready)).toBe(true);
    expect(readyToMarkKnown([dorian, { ...dorian, id: 'other' }], ready)).toEqual([dorian]);
    // Only Learning items with a target are ever ready.
    expect(isReadyToMarkKnown({ ...dorian, status: 'known' }, ready)).toBe(false);
    expect(isReadyToMarkKnown({ ...dorian, targetTempo: undefined }, ready)).toBe(false);
  });

  it('counts moves to known within the period', () => {
    const item = (over: Partial<Item>) => ({ status: 'known' as const, ...over });
    expect(
      knownMoves(
        [
          item({ statusChangedAt: daysAgo(2) }),
          item({ statusChangedAt: daysAgo(29) }),
          item({ statusChangedAt: daysAgo(31) }), // too long ago
          item({ statusChangedAt: undefined }), // always Known
          item({ status: 'learning', statusChangedAt: daysAgo(1) }), // moved back
          item({ statusChangedAt: daysAgo(3), deletedAt: daysAgo(1) }),
        ],
        NOW,
      ),
    ).toBe(2);
  });
});
