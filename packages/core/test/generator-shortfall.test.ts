import { describe, expect, it } from 'vitest';
import { generateSession, shortfallMessage, type Item } from '../src/index';
import { library } from './fixtures';

const now = new Date('2026-11-30T09:00:00.000Z');

function statuses(items: readonly Item[], r: { entries: { itemId: string }[] }) {
  const byId = new Map(items.map((i) => [i.id, i.status]));
  const s = r.entries.map((e) => byId.get(e.itemId));
  return { known: s.filter((x) => x === 'known').length, learning: s.filter((x) => x === 'learning').length };
}

describe('generator: not enough items for the mode', () => {
  it('fills missing learning slots with known items', () => {
    const items = library(5, 1);
    const r = generateSession({ items, mode: 'challenge', lengthMinutes: 15, now, seed: 1 });
    expect(statuses(items, r)).toEqual({ known: 2, learning: 1 });
    expect(r.shortfall).toEqual({ status: 'learning', available: 1 });
    expect(shortfallMessage(r, 'challenge')).toBe('Only 1 Learning item. Challenge will be 67/33 today.');
  });

  it('fills missing known slots with learning items in practice mode', () => {
    const items = library(2, 10);
    const r = generateSession({ items, mode: 'practice', lengthMinutes: 30, now, seed: 1 });
    expect(r.entries).toHaveLength(6);
    expect(statuses(items, r)).toEqual({ known: 2, learning: 4 });
    expect(r.shortfall).toEqual({ status: 'known', available: 2 });
    expect(shortfallMessage(r, 'practice')).toBe('Only 2 Known items. Practice will be 33/67 today.');
  });

  it('just play returns fewer entries instead of adding learning items', () => {
    const items = library(4, 10);
    const r = generateSession({ items, mode: 'just-play', lengthMinutes: 30, now, seed: 1 });
    expect(statuses(items, r)).toEqual({ known: 4, learning: 0 });
    expect(r.shortfall).toEqual({ status: 'known', available: 4 });
    expect(shortfallMessage(r, 'just-play')).toBe('Only 4 Known items, so this session is 20 minutes.');
  });

  it('reports requested and actual splits', () => {
    const items = library(5, 1);
    const r = generateSession({ items, mode: 'challenge', lengthMinutes: 15, now, seed: 1 });
    expect(r.requested).toEqual({ known: 1, learning: 2 });
    expect(r.actual).toEqual({ known: 2, learning: 1 });

    const enough = generateSession({ items: library(9, 9), mode: 'practice', lengthMinutes: 30, now, seed: 1 });
    expect(enough.shortfall).toBeUndefined();
    expect(shortfallMessage(enough, 'practice')).toBeUndefined();
  });

  it('uses every item once when the library is smaller than the slots', () => {
    const items = library(2, 2);
    const r = generateSession({ items, mode: 'practice', lengthMinutes: 60, now, seed: 1 });
    expect(new Set(r.entries.map((e) => e.itemId))).toEqual(new Set(items.map((i) => i.id)));
    expect(r.actual).toEqual({ known: 2, learning: 2 });
    expect(shortfallMessage(r, 'practice')).toBe('Only 4 items in your library, so this session is 20 minutes.');
  });
});
