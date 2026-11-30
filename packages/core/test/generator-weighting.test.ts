import { describe, expect, it } from 'vitest';
import { generateSession, itemWeight, latestOutcomes, type SessionEntry } from '../src/index';
import { library, storedItem } from './fixtures';

const now = new Date('2026-11-30T09:00:00.000Z');
const ids = (r: { entries: { itemId: string }[] }) => r.entries.map((e) => e.itemId);

/** Share of runs in which each item id is picked, for a 1-slot session. */
function pickShares(items: ReturnType<typeof storedItem>[], runs: number, extra = {}) {
  const counts = new Map<string, number>();
  for (let seed = 1; seed <= runs; seed++) {
    const r = generateSession({
      items,
      mode: 'just-play',
      lengthMinutes: 15,
      slotMinutes: 15,
      now,
      seed,
      ...extra,
    });
    for (const id of ids(r)) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return (id: string) => (counts.get(id) ?? 0) / runs;
}

// Due items come first (GEN-8, test/review.test.ts); these cover the weighted draw.
describe('generator: weighted random draw', () => {
  it('same seed gives the same session', () => {
    const items = library(10, 10, { lastPlayedAt: '2026-11-25T09:00:00.000Z' });
    const input = { items, mode: 'practice' as const, lengthMinutes: 30 as const, now, seed: 99 };
    expect(generateSession(input)).toEqual(generateSession(input));
    const differs = [100, 101, 102, 103, 104].some(
      (seed) => JSON.stringify(ids(generateSession({ ...input, seed }))) !== JSON.stringify(ids(generateSession(input))),
    );
    expect(differs).toBe(true);
  });

  it('no item appears twice', () => {
    const items = library(8, 8, { lastPlayedAt: '2026-11-28T09:00:00.000Z' });
    for (let seed = 0; seed < 200; seed++) {
      const r = generateSession({ items, mode: 'challenge', lengthMinutes: 60, now, seed });
      expect(new Set(ids(r)).size).toBe(r.entries.length);
    }
  });

  it('never-played items count as 30 days', () => {
    const never = storedItem({ status: 'known' });
    expect(itemWeight(never, now)).toBe(31);
    expect(itemWeight(storedItem({ daysAgo: 30 }), now)).toBe(31);
    expect(itemWeight(storedItem({ daysAgo: 90 }), now)).toBe(31);
    expect(itemWeight(storedItem({ daysAgo: 3 }), now)).toBe(4);
  });

  it('struggled items are weighted 1.5 times', () => {
    const a = storedItem({ status: 'known', daysAgo: 4 });
    const b = storedItem({ status: 'known', daysAgo: 4 });
    expect(itemWeight(a, now, 'struggled')).toBe(7.5);
    expect(itemWeight(a, now, 'done')).toBe(5);
    const share = pickShares([a, b], 10_000, { lastOutcomes: new Map([[a.id, 'struggled' as const]]) });
    expect(Math.abs(share(a.id) - 0.6)).toBeLessThan(0.03);
  });

  it('older items are picked more often over 10,000 seeded runs', () => {
    // Weights 1, 5 and 10 out of 16.
    // None is due yet, so all three go to the weighted draw.
    const items = [0, 4, 9].map((daysAgo) =>
      storedItem({ status: 'known', daysAgo, intervalDays: 30 }),
    );
    const share = pickShares(items, 10_000);
    const expected = [1 / 16, 5 / 16, 10 / 16];
    items.forEach((item, i) => {
      expect(Math.abs(share(item.id) - (expected[i] as number))).toBeLessThan(0.03);
    });
  });

  it('first item is known when any known item is chosen', () => {
    const items = library(5, 10, { lastPlayedAt: '2026-11-27T09:00:00.000Z' });
    const known = new Set(items.filter((i) => i.status === 'known').map((i) => i.id));
    for (let seed = 0; seed < 200; seed++) {
      const r = generateSession({ items, mode: 'challenge', lengthMinutes: 30, now, seed });
      expect(known.has(r.entries[0]?.itemId ?? '')).toBe(true);
    }
  });

  it('empty library gives an empty session', () => {
    const r = generateSession({ items: [], mode: 'practice', lengthMinutes: 30, now, seed: 1 });
    expect(r.entries).toEqual([]);
    expect(r.actual).toEqual({ known: 0, learning: 0 });
  });

  it('latestOutcomes keeps the most recently logged outcome per item', () => {
    const entry = (itemId: string, outcome: SessionEntry['outcome'], updatedAt: string): SessionEntry => ({
      id: `${itemId}-${updatedAt}`,
      sessionId: 's',
      itemId,
      position: 0,
      plannedSeconds: 300,
      outcome,
      createdAt: updatedAt,
      updatedAt,
    });
    const map = latestOutcomes([
      entry('a', 'struggled', '2026-11-20T00:00:00.000Z'),
      entry('a', 'nailed', '2026-11-25T00:00:00.000Z'),
      entry('b', 'struggled', '2026-11-26T00:00:00.000Z'),
      entry('b', undefined, '2026-11-29T00:00:00.000Z'),
    ]);
    expect(map.get('a')).toBe('nailed');
    expect(map.get('b')).toBe('struggled');
  });
});

describe('generator and deleted items', () => {
  it('generator ignores deleted items', () => {
    const live = storedItem({ status: 'known', daysAgo: 20 });
    const gone = storedItem({ status: 'known', daysAgo: 40, deletedAt: '2026-11-29T09:00:00.000Z' });
    for (let seed = 0; seed < 20; seed++) {
      const r = generateSession({ items: [live, gone], mode: 'just-play', lengthMinutes: 15, now, seed });
      expect(ids(r)).toEqual([live.id]);
    }
  });
});
