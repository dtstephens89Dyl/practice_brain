import { describe, expect, it } from 'vitest';
import {
  filterChoices,
  generateSession,
  matchesFilters,
  shortfallMessage,
  type Item,
} from '../src/index';
import { storedItem } from './fixtures';

const now = new Date('2026-11-30T09:00:00.000Z');
const quiet = { lastPlayedAt: '2026-11-29T09:00:00.000Z', intervalDays: 30 };

const blues = storedItem({ ...quiet, name: 'Blues', genre: 'Blues', tags: ['bends'], keys: ['A', 'E'] });
const jazz = storedItem({ ...quiet, name: 'Jazz', genre: 'Jazz', tags: ['sweep'], keys: ['Bb'] });
const rockBends = storedItem({ ...quiet, name: 'Rock', genre: 'Rock', tags: ['bends', 'vibrato'], keys: ['E'] });
const plain = storedItem({ ...quiet, name: 'Plain', tags: [], keys: [] });
const all: Item[] = [blues, jazz, rockBends, plain];

describe('session filters (GEN-10)', () => {
  it('filters combine any within a row and all across rows', () => {
    const names = (f: Parameters<typeof matchesFilters>[1]) =>
      all.filter((i) => matchesFilters(i, f)).map((i) => i.name);
    expect(names({})).toEqual(['Blues', 'Jazz', 'Rock', 'Plain']);
    expect(names({ genres: ['Blues', 'Jazz'] })).toEqual(['Blues', 'Jazz']);
    expect(names({ tags: ['bends'] })).toEqual(['Blues', 'Rock']);
    expect(names({ genres: ['Blues', 'Jazz'], tags: ['bends'] })).toEqual(['Blues']);
    expect(names({ tags: ['bends'], keys: ['E'] })).toEqual(['Blues', 'Rock']);
    expect(names({ genres: [], tags: [], keys: [] })).toEqual(['Blues', 'Jazz', 'Rock', 'Plain']);

    expect(filterChoices(all)).toEqual({
      genres: ['Blues', 'Jazz', 'Rock'],
      tags: ['bends', 'sweep', 'vibrato'],
      // Keys in picker order.
      keys: ['E', 'A', 'Bb'],
    });
  });

  it('a key filter sets the entry key', () => {
    const r = generateSession({
      items: all,
      mode: 'just-play',
      lengthMinutes: 15,
      now,
      seed: 3,
      filters: { keys: ['E', 'A'] },
    });
    const byId = new Map(r.entries.map((e) => [e.itemId, e.key]));
    // Blues has A and E: E is chosen first, so it plays in E.
    expect(byId.get(blues.id)).toBe('E');
    expect(byId.get(rockBends.id)).toBe('E');
    expect(byId.has(jazz.id)).toBe(false);
    const unfiltered = generateSession({ items: all, mode: 'just-play', lengthMinutes: 15, now, seed: 3 });
    expect(unfiltered.entries.every((e) => e.key === undefined)).toBe(true);
  });

  it('too few matches gives a shorter session with a message', () => {
    for (const mode of ['just-play', 'practice', 'mix'] as const) {
      const r = generateSession({
        items: all,
        mode,
        lengthMinutes: 30,
        now,
        seed: 1,
        filters: { tags: ['bends'] },
      });
      expect(r.entries).toHaveLength(2);
      expect(shortfallMessage(r, mode)).toBe('Only 2 items match your filters.');
    }
  });
});
