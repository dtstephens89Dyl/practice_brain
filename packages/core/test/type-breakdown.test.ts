import { describe, expect, it } from 'vitest';
import type { Item, Outcome } from '../src/model';
import { typeBreakdown } from '../src/typeBreakdown';

const NOW = new Date(2026, 10, 30, 12); // 30 Nov, local time

type Row = Pick<Item, 'id' | 'type' | 'status' | 'deletedAt'>;
const item = (id: string, type: Item['type'], status: Item['status'], deletedAt?: string): Row => ({
  id,
  type,
  status,
  ...(deletedAt === undefined ? {} : { deletedAt }),
});
const logged = (itemId: string, seconds: number, at: Date, outcome: Outcome = 'done') => ({
  itemId,
  outcome,
  actualSeconds: seconds,
  updatedAt: at.toISOString(),
});

describe('songs and scales breakdown', () => {
  it('counts known and learning per type', () => {
    const items = [
      item('s1', 'song', 'known'),
      item('s2', 'song', 'learning'),
      item('s3', 'song', 'learning'),
      item('c1', 'scale', 'known'),
      item('l1', 'lick', 'known', '2026-11-01T00:00:00.000Z'), // deleted
    ];
    const rows = typeBreakdown(items, [], NOW);
    expect(rows.map((r) => [r.type, r.known, r.learning])).toEqual([
      ['song', 1, 2],
      ['scale', 1, 0],
      ['lick', 0, 0],
      ['exercise', 0, 0],
    ]);
  });

  it('minutes this month per type', () => {
    const items = [
      item('s1', 'song', 'known'),
      item('c1', 'scale', 'learning'),
      item('gone', 'lick', 'known', '2026-11-20T00:00:00.000Z'),
    ];
    const entries = [
      logged('s1', 600, new Date(2026, 10, 2)),
      logged('s1', 300, new Date(2026, 10, 30, 9)),
      logged('s1', 900, new Date(2026, 9, 31, 23)), // last month
      logged('c1', 240, new Date(2026, 10, 1, 0, 5)),
      logged('c1', 600, new Date(2026, 10, 3), 'skipped'),
      logged('gone', 120, new Date(2026, 10, 10)), // played before it was deleted
    ];
    const minutes = typeBreakdown(items, entries, NOW).map((r) => [r.type, r.monthSeconds / 60]);
    expect(minutes).toEqual([
      ['song', 15],
      ['scale', 4],
      ['lick', 2],
      ['exercise', 0],
    ]);
  });
});
