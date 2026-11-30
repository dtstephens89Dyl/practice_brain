import { describe, expect, it } from 'vitest';
import { applyOutcome, nailedSuggestion, outcomePatch, type Outcome } from '../src/index';
import { storedItem } from './fixtures';

const now = new Date('2026-11-30T09:00:00.000Z');
// Rotation off: currentKey becomes the key played (GEN-7 covers rotation).
const item = storedItem({
  keys: ['A', 'D'],
  currentKey: 'A',
  tempo: 100,
  daysAgo: 5,
  rotateKeys: false,
});

describe('logging rules', () => {
  it('applyOutcome sets lastPlayedAt for nailed, done and struggled', () => {
    for (const outcome of ['nailed', 'done', 'struggled'] as Outcome[]) {
      expect(applyOutcome(item, { outcome }, now).lastPlayedAt).toBe('2026-11-30T09:00:00.000Z');
    }
  });

  it('applyOutcome leaves lastPlayedAt alone for skipped', () => {
    const next = applyOutcome(
      item,
      { outcome: 'skipped', tempoEnd: 120, key: 'D', note: 'tomorrow' },
      now,
    );
    expect(next.lastPlayedAt).toBe(item.lastPlayedAt);
    expect(next.tempo).toBe(100);
    expect(next.currentKey).toBe('A');
    expect(next.lastNote).toBe('tomorrow');
  });

  it('applyOutcome copies tempoEnd to the item tempo', () => {
    const next = applyOutcome(
      item,
      { outcome: 'done', tempoEnd: 104, key: 'D', note: ' watch the shift ' },
      now,
    );
    expect(next.tempo).toBe(104);
    expect(next.currentKey).toBe('D');
    expect(next.lastNote).toBe('watch the shift');
    expect(applyOutcome(item, { outcome: 'done' }, now).tempo).toBe(100);
    expect(outcomePatch(item, { outcome: 'done', tempoEnd: 104 }, now)).toEqual({
      lastPlayedAt: '2026-11-30T09:00:00.000Z',
      tempo: 104,
      currentKey: 'A',
      lastNote: undefined,
      intervalDays: expect.any(Number),
      dueAt: expect.any(String),
    });
  });

  it('nailed suggests tempo plus 4', () => {
    expect(nailedSuggestion(112)).toBe('Clean at 112. Try 116 next time.');
    expect(nailedSuggestion(undefined)).toBeUndefined();
  });
});
