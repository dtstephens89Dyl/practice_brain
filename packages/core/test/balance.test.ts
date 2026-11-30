import { describe, expect, it } from 'vitest';
import { libraryBalance } from '../src/progress';

const NOW = new Date('2026-11-30T12:00:00Z');
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

describe('library balance', () => {
  it('library balance counts known, learning and stale', () => {
    expect(
      libraryBalance(
        [
          { status: 'known', lastPlayedAt: daysAgo(1) },
          { status: 'known', lastPlayedAt: daysAgo(20) }, // stale
          { status: 'learning', lastPlayedAt: daysAgo(13) },
          { status: 'learning', lastPlayedAt: daysAgo(14) }, // stale
          { status: 'learning' }, // never played: stale
          { status: 'known', deletedAt: daysAgo(2) }, // removed
        ],
        NOW,
      ),
    ).toEqual({ known: 2, learning: 3, stale: 3 });
  });
});
