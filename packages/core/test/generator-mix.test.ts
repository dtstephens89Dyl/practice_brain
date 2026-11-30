import { describe, expect, it } from 'vitest';
import { MODE_LABELS, SESSION_MODES, generateSession, shortfallMessage } from '../src/index';
import { library, storedItem } from './fixtures';

const now = new Date('2026-11-30T09:00:00.000Z');

describe('Mix mode (GEN-9)', () => {
  it('mix draws from known and learning together', () => {
    expect(SESSION_MODES).toEqual(['just-play', 'practice', 'challenge', 'mix']);
    expect(MODE_LABELS.mix).toBe('Mix');
    const items = library(6, 6, { lastPlayedAt: '2026-11-28T09:00:00.000Z', intervalDays: 30 });
    const shares = new Set<number>();
    for (let seed = 0; seed < 100; seed++) {
      const r = generateSession({ items, mode: 'mix', lengthMinutes: 30, now, seed });
      expect(r.entries).toHaveLength(6);
      expect(new Set(r.entries.map((e) => e.itemId)).size).toBe(6);
      expect(r.actual.known + r.actual.learning).toBe(6);
      shares.add(r.actual.learning);
    }
    // No fixed split: the Learning count varies with the draw.
    expect(shares.size).toBeGreaterThan(2);

    // Due items still come first, whatever their status.
    const due = [
      storedItem({ status: 'learning', dueAt: '2026-11-20T09:00:00.000Z', intervalDays: 2 }),
      storedItem({ status: 'known', dueAt: '2026-11-21T09:00:00.000Z', intervalDays: 7 }),
    ];
    const r = generateSession({ items: [...items, ...due], mode: 'mix', lengthMinutes: 15, now, seed: 4 });
    expect(r.entries.map((e) => e.itemId)).toEqual(expect.arrayContaining(due.map((i) => i.id)));
  });

  it('mix still opens with a known warm-up', () => {
    const items = library(2, 10, { lastPlayedAt: '2026-11-28T09:00:00.000Z', intervalDays: 30 });
    const known = new Set(items.filter((i) => i.status === 'known').map((i) => i.id));
    for (let seed = 0; seed < 200; seed++) {
      const r = generateSession({ items, mode: 'mix', lengthMinutes: 60, now, seed });
      if (r.actual.known === 0) {
        expect(r.entries[0]?.warmUp).toBeUndefined();
        continue;
      }
      expect(known.has(r.entries[0]?.itemId ?? '')).toBe(true);
      expect(r.entries[0]?.warmUp).toBe(true);
    }
  });

  it('a small library makes a shorter mix', () => {
    const r = generateSession({ items: library(1, 2), mode: 'mix', lengthMinutes: 30, now, seed: 1 });
    expect(r.entries).toHaveLength(3);
    expect(shortfallMessage(r, 'mix')).toBe('Only 3 items in your library, so this session is 15 minutes.');
  });
});
