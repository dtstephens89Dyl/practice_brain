import { describe, expect, it } from 'vitest';
import { browseLibrary, daysSincePlayed, isStale } from '../src/index';
import { storedItem } from './fixtures';

const now = new Date('2026-11-30T09:00:00.000Z');

describe('library browsing', () => {
  it('daysSincePlayed counts whole days and is undefined for new items', () => {
    expect(daysSincePlayed({}, now)).toBeUndefined();
    expect(daysSincePlayed({ lastPlayedAt: '2026-11-30T08:00:00.000Z' }, now)).toBe(0);
    expect(daysSincePlayed({ lastPlayedAt: '2026-11-29T09:00:00.000Z' }, now)).toBe(1);
    expect(daysSincePlayed({ lastPlayedAt: '2026-11-28T09:00:01.000Z' }, now)).toBe(1);
    expect(daysSincePlayed({ lastPlayedAt: '2026-11-16T09:00:00.000Z' }, now)).toBe(14);
  });

  it('isStale is true from 14 days', () => {
    expect(isStale(storedItem({ daysAgo: 13 }), now)).toBe(false);
    expect(isStale(storedItem({ daysAgo: 14 }), now)).toBe(true);
    expect(isStale(storedItem({ daysAgo: 60 }), now)).toBe(true);
    expect(isStale(storedItem({}), now)).toBe(true);
  });

  const items = [
    storedItem({ name: 'Spider exercise', status: 'known', daysAgo: 2, tags: ['finger independence'] }),
    storedItem({ name: 'A Dorian', status: 'learning', daysAgo: 20, tags: ['alt picking'] }),
    storedItem({ name: 'Blues lick 2', status: 'learning', daysAgo: 5, tags: ['bends'] }),
    storedItem({ name: 'Blues lick 10', status: 'known', daysAgo: 40, tags: [] }),
    storedItem({ name: 'Old etude', status: 'known', deletedAt: '2026-11-01T00:00:00.000Z' }),
  ];
  const names = (o: Parameters<typeof browseLibrary>[1]) => browseLibrary(items, o, now).map((i) => i.name);

  it('sorts most stale first by default, or by name', () => {
    expect(names({})).toEqual(['Blues lick 10', 'A Dorian', 'Blues lick 2', 'Spider exercise']);
    expect(names({ sort: 'name' })).toEqual(['A Dorian', 'Blues lick 2', 'Blues lick 10', 'Spider exercise']);
  });

  it('filters by status and staleness, and searches names and tags', () => {
    expect(names({ filter: 'learning' })).toEqual(['A Dorian', 'Blues lick 2']);
    expect(names({ filter: 'known' })).toEqual(['Blues lick 10', 'Spider exercise']);
    expect(names({ filter: 'stale' })).toEqual(['Blues lick 10', 'A Dorian']);
    expect(names({ query: 'blues' })).toEqual(['Blues lick 10', 'Blues lick 2']);
    expect(names({ query: 'ALT PICK' })).toEqual(['A Dorian']);
  });
});
