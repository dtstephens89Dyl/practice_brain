import { describe, expect, it } from 'vitest';
import type { Item } from '../src/model';
import { storedItem } from './fixtures';
import { generateSession } from '../src/generator';
import { applyOutcome } from '../src/logging';
import { cleanSpotNote, cleanSpotPatch, spotCleanLine } from '../src/spots';
import { barsLabel, makeSpot, nestSpots, orderBars, spotsOf, validBars } from '../src/spots';

const song: Item = {
  id: 'song',
  name: 'Night tune',
  type: 'song',
  status: 'known',
  keys: ['E'],
  currentKey: 'E',
  tonality: 'minor',
  genre: 'Blues',
  tags: ['bends'],
  tempo: 100,
  targetTempo: 120,
  score: { kind: 'alphatex', source: '0.6 2.6 | 3.6 5.6' },
  fromMemory: true,
  lastPlayedAt: '2026-11-29T09:00:00.000Z',
  createdAt: '2026-11-01T09:00:00.000Z',
  updatedAt: '2026-11-29T09:00:00.000Z',
};

describe('problem spots', () => {
  it('a spot copies key and target and starts 20 percent slower', () => {
    expect(makeSpot(song, { start: 9, end: 12 })).toEqual({
      name: 'Night tune · bars 9–12',
      type: 'song',
      status: 'learning',
      keys: ['E'],
      currentKey: 'E',
      tonality: 'minor',
      genre: 'Blues',
      tags: ['bends'],
      score: song.score,
      tempo: 80,
      targetTempo: 120,
      parentId: 'song',
      bars: { start: 9, end: 12 },
    });
    expect(makeSpot({ ...song, tempo: 97 }, { start: 3, end: 3 }).tempo).toBe(78);
    const bare = makeSpot(
      { ...song, tempo: undefined, targetTempo: undefined },
      { start: 1, end: 2 },
    );
    expect(bare.tempo).toBeUndefined();
    expect(bare.targetTempo).toBeUndefined();
  });

  it('labels and checks bars', () => {
    expect(barsLabel({ start: 9, end: 9 })).toBe('bar 9');
    expect(orderBars(12, 9)).toEqual({ start: 9, end: 12 });
    expect(validBars({ start: 9, end: 12 })).toBe(true);
    expect(validBars({ start: 0, end: 2 })).toBe(false);
    expect(validBars({ start: 5, end: 4 })).toBe(false);
    expect(validBars({ start: 1.5, end: 4 })).toBe(false);
    expect(validBars({ start: 9, end: 12 }, 10)).toBe(false);
  });

  it('lists spots under their parent', () => {
    const item = (id: string, over: Partial<Item> = {}) => ({ id, ...over });
    const list = [
      item('a'),
      item('a-late', { parentId: 'song', bars: { start: 20, end: 24 } }),
      item('b'),
      item('song'),
      item('a-early', { parentId: 'song', bars: { start: 9, end: 12 } }),
      item('orphan', { parentId: 'gone', bars: { start: 1, end: 2 } }),
      item('removed', { parentId: 'song', bars: { start: 1, end: 2 }, deletedAt: 'x' }),
    ];
    expect(nestSpots(list).map((i) => i.id)).toEqual([
      'a',
      'b',
      'song',
      'a-early',
      'a-late',
      'orphan',
    ]);
    expect(spotsOf(list, 'song').map((i) => i.id)).toEqual(['a-early', 'a-late']);
  });

  it('the generator treats spots as ordinary items in their status pool', () => {
    const parent = storedItem({ status: 'known', daysAgo: 1 });
    const spot = storedItem({
      status: 'learning',
      parentId: parent.id,
      bars: { start: 9, end: 12 },
    });
    const r = generateSession({
      items: [parent, spot],
      mode: 'challenge',
      lengthMinutes: 15,
      now: new Date('2026-11-30T09:00:00.000Z'),
      seed: 3,
    });
    expect(r.entries.map((e) => e.itemId)).toContain(spot.id);
    expect(r.actual.learning).toBeGreaterThan(0);
  });

  it('a clean spot goes back into context once', () => {
    expect(spotCleanLine({ type: 'song', bars: { start: 9, end: 12 } })).toBe(
      'Bars 9–12 are clean at goal. Play them in the full song next time.',
    );
    expect(spotCleanLine({ type: 'lick', bars: { start: 3, end: 3 } })).toBe(
      'Bar 3 is clean at goal. Play it in the full lick next time.',
    );
    expect(spotCleanLine({ type: 'song' })).toBeUndefined();

    const first = cleanSpotPatch({}, { bars: { start: 9, end: 12 } });
    expect(first).toEqual({ cleanSpots: [{ start: 9, end: 12 }] });
    const both = {
      ...cleanSpotPatch({ cleanSpots: [{ start: 9, end: 12 }] }, { bars: { start: 1, end: 4 } }),
    };
    expect(cleanSpotNote(both)).toBe('Spot clean: bars 1–4 · bars 9–12');
    expect(cleanSpotPatch(both, { bars: { start: 9, end: 12 } })).toEqual({});

    // Shown in one session: logging the parent clears it, a skip doesn't.
    const parent = { ...song, cleanSpots: [{ start: 9, end: 12 }] };
    const now = new Date('2026-11-30T09:00:00.000Z');
    expect(applyOutcome(parent, { outcome: 'skipped' }, now).cleanSpots).toHaveLength(1);
    expect(applyOutcome(parent, { outcome: 'done' }, now).cleanSpots).toBeUndefined();
  });
});
