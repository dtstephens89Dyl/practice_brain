import { describe, expect, it } from 'vitest';
import {
  SESSION_LENGTHS,
  generateSession,
  slotCount,
  type Item,
  type SessionLength,
  type SessionMode,
} from '../src/index';
import { library } from './fixtures';

const now = new Date('2026-11-30T09:00:00.000Z');

function countByStatus(items: readonly Item[], ids: readonly string[]) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const statuses = ids.map((id) => byId.get(id)?.status);
  return {
    known: statuses.filter((s) => s === 'known').length,
    learning: statuses.filter((s) => s === 'learning').length,
  };
}

describe('generator: split slots by mode', () => {
  it('slots are length divided by five minutes', () => {
    expect(SESSION_LENGTHS.map((l) => slotCount(l))).toEqual([3, 6, 9, 12]);
    expect(slotCount(30, 10)).toBe(3);
  });

  const table: [SessionLength, SessionMode, number, number][] = [
    [15, 'just-play', 3, 0],
    [15, 'practice', 2, 1],
    [15, 'challenge', 1, 2],
    [30, 'just-play', 6, 0],
    [30, 'practice', 4, 2],
    [30, 'challenge', 1, 5],
    [45, 'just-play', 9, 0],
    [45, 'practice', 5, 4],
    [45, 'challenge', 2, 7],
    [60, 'just-play', 12, 0],
    [60, 'practice', 7, 5],
    [60, 'challenge', 2, 10],
  ];

  it('split table matches for every mode and length', () => {
    const items = library(20, 20);
    for (const [lengthMinutes, mode, known, learning] of table) {
      const result = generateSession({ items, mode, lengthMinutes, now, seed: 1 });
      const counts = countByStatus(
        items,
        result.entries.map((e) => e.itemId),
      );
      expect({ lengthMinutes, mode, ...counts }).toEqual({ lengthMinutes, mode, known, learning });
      expect(result.requested).toEqual({ known, learning });
      expect(result.actual).toEqual({ known, learning });
    }
  });

  it('just play never includes learning items', () => {
    const items = library(20, 20);
    for (const lengthMinutes of SESSION_LENGTHS) {
      for (let seed = 0; seed < 25; seed++) {
        const result = generateSession({ items, mode: 'just-play', lengthMinutes, now, seed });
        const counts = countByStatus(
          items,
          result.entries.map((e) => e.itemId),
        );
        expect(counts.learning).toBe(0);
      }
    }
  });

  it('every entry is planned for 300 seconds', () => {
    const items = library(20, 20);
    const result = generateSession({ items, mode: 'practice', lengthMinutes: 60, now, seed: 3 });
    expect(result.entries).toHaveLength(12);
    expect(result.entries.every((e) => e.plannedSeconds === 300)).toBe(true);
  });
});
