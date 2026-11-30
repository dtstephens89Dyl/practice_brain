import { describe, expect, it } from 'vitest';
import { libraryBalance } from '../src/progress';

const NOW = new Date('2026-11-30T12:00:00Z');
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

describe('library balance', () => {
  it('library balance counts known, learning and due', () => {
    expect(
      libraryBalance(
        [
          { status: 'known', lastPlayedAt: daysAgo(1) },
          { status: 'known', lastPlayedAt: daysAgo(20) }, // due: 7-day start interval
          { status: 'learning', lastPlayedAt: daysAgo(1) },
          { status: 'learning', lastPlayedAt: daysAgo(3), intervalDays: 8 },
          { status: 'learning' }, // never played: due now
          { status: 'known', deletedAt: daysAgo(2) }, // removed
        ],
        NOW,
      ),
    ).toEqual({ known: 2, learning: 3, due: 2 });
  });
});
