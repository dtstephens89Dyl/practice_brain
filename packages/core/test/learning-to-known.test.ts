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
  it('ready to mark known after 3 sessions at goal', () => {
    const entries = [entry('s0', 100), entry('s1', 120), entry('s2', 124), entry('s3', 120)];
    expect(isReadyToMarkKnown(dorian, entries)).toBe(true);
    expect(readyToMarkKnown([dorian, { ...dorian, id: 'other' }], entries)).toEqual([dorian]);
    // Only Learning items with a target are ever ready.
    expect(isReadyToMarkKnown({ ...dorian, status: 'known' }, entries)).toBe(false);
    expect(isReadyToMarkKnown({ ...dorian, targetTempo: undefined }, entries)).toBe(false);
  });

  it('not ready when one of the last 3 was below goal', () => {
    const entries = [entry('s1', 120), entry('s2', 116), entry('s3', 124)];
    expect(isReadyToMarkKnown(dorian, entries)).toBe(false);
    // A skipped entry doesn't count either way.
    const withSkip = [...entries, entry('s4', 120), entry('s5', 60, { outcome: 'skipped' })];
    expect(isReadyToMarkKnown(dorian, withSkip)).toBe(false);
    expect(isReadyToMarkKnown(dorian, [...withSkip, entry('s6', 128)])).toBe(true);
  });

  it('not ready when the 3 entries are in fewer than 3 sessions', () => {
    const entries = [entry('s1', 120), entry('s2', 124), entry('s2', 128)];
    expect(isReadyToMarkKnown(dorian, entries)).toBe(false);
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
