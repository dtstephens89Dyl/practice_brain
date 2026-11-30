import { describe, expect, it } from 'vitest';
import {
  applyOutcome,
  generateSession,
  intervalOf,
  isDue,
  type Item,
} from '../src/index';
import { storedItem } from './fixtures';

const now = new Date('2026-11-30T09:00:00.000Z');
const DAY = 86_400_000;
const ids = (r: { entries: { itemId: string }[] }) => r.entries.map((e) => e.itemId);
const inDays = (days: number) => new Date(now.getTime() + days * DAY).toISOString();

describe('review dates that stretch (GEN-8)', () => {
  it('nailed doubles the interval up to 60 days', () => {
    const item = storedItem({ status: 'learning', intervalDays: 8 });
    const next = applyOutcome(item, { outcome: 'nailed' }, now);
    expect(next.intervalDays).toBe(16);
    expect(next.dueAt).toBe(inDays(16));
    expect(applyOutcome({ ...item, intervalDays: 40 }, { outcome: 'nailed' }, now).intervalDays).toBe(60);
    const done = applyOutcome(item, { outcome: 'done' }, now);
    expect(done.intervalDays).toBe(8);
    expect(done.dueAt).toBe(inDays(8));
    const skipped = applyOutcome(item, { outcome: 'skipped' }, now);
    expect(skipped.intervalDays).toBe(8);
    expect(skipped.dueAt).toBeUndefined();
  });

  it('struggled resets the interval to one day', () => {
    const item = storedItem({ status: 'known', intervalDays: 30 });
    const next = applyOutcome(item, { outcome: 'struggled' }, now);
    expect(next.intervalDays).toBe(1);
    expect(next.dueAt).toBe(inDays(1));
  });

  it('items without an interval start at 7 or 2 days', () => {
    expect(intervalOf(storedItem({ status: 'known' }))).toBe(7);
    expect(intervalOf(storedItem({ status: 'learning' }))).toBe(2);
    expect(applyOutcome(storedItem({ status: 'known' }), { outcome: 'nailed' }, now).intervalDays).toBe(14);
    // Due from lastPlayedAt; never played is due now.
    expect(isDue(storedItem({ status: 'known', daysAgo: 6 }), now)).toBe(false);
    expect(isDue(storedItem({ status: 'known', daysAgo: 7 }), now)).toBe(true);
    expect(isDue(storedItem({ status: 'learning', daysAgo: 2 }), now)).toBe(true);
    expect(isDue(storedItem({ status: 'learning' }), now)).toBe(true);
    expect(isDue(storedItem({ status: 'known', daysAgo: 30, dueAt: inDays(1) }), now)).toBe(false);
  });

  it('overdue items are picked before others, most overdue first', () => {
    const notDue = Array.from({ length: 10 }, () =>
      storedItem({ status: 'known', daysAgo: 1, intervalDays: 30, dueAt: inDays(29) }),
    );
    // Days overdue ÷ interval: 2/1 = 2, 10/20 = 0.5, 6/2 = 3, 1/10 = 0.1.
    const due: Item[] = [
      storedItem({ status: 'known', name: 'two', intervalDays: 1, dueAt: inDays(-2) }),
      storedItem({ status: 'known', name: 'half', intervalDays: 20, dueAt: inDays(-10) }),
      storedItem({ status: 'known', name: 'three', intervalDays: 2, dueAt: inDays(-6) }),
      storedItem({ status: 'known', name: 'tenth', intervalDays: 10, dueAt: inDays(-1) }),
    ];
    for (let seed = 0; seed < 50; seed++) {
      const r = generateSession({
        items: [...notDue, ...due],
        mode: 'just-play',
        lengthMinutes: 15,
        now,
        seed,
      });
      const names = ids(r).map((id) => due.find((i) => i.id === id)?.name);
      expect([...names].sort()).toEqual(['half', 'three', 'two']);
    }
  });

  it('a learning item played today is not picked again today', () => {
    const earlier = new Date(now.getTime() - 2 * 3_600_000).toISOString();
    const today = storedItem({ status: 'learning', lastPlayedAt: earlier, intervalDays: 1, dueAt: earlier });
    const others = Array.from({ length: 4 }, () => storedItem({ status: 'learning', daysAgo: 1 }));
    const known = Array.from({ length: 6 }, () => storedItem({ status: 'known', daysAgo: 1 }));
    for (let seed = 0; seed < 50; seed++) {
      const r = generateSession({
        items: [today, ...others, ...known],
        mode: 'challenge',
        lengthMinutes: 15,
        now,
        seed,
      });
      expect(ids(r)).not.toContain(today.id);
    }
    // When the pool would run short, it comes back.
    const short = generateSession({
      items: [today, others[0] as Item, ...known],
      mode: 'challenge',
      lengthMinutes: 15,
      now,
      seed: 1,
    });
    expect(ids(short)).toContain(today.id);
  });
});
