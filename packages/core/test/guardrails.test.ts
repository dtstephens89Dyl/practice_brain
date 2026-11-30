import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  applyOutcome,
  breakAfterIndex,
  generateSession,
  hadTension,
  nailedSuggestion,
  warmUpTempo,
  type SessionEntry,
} from '../src/index';
import { library, storedItem } from './fixtures';

const now = new Date('2026-11-30T09:00:00.000Z');

function entry(o: Partial<SessionEntry>): SessionEntry {
  return {
    id: randomUUID(),
    sessionId: 's-old',
    itemId: 'item-x',
    position: 0,
    plannedSeconds: 300,
    outcome: 'done',
    createdAt: '2026-11-20T09:00:00.000Z',
    updatedAt: '2026-11-20T09:00:00.000Z',
    ...o,
  };
}

describe('guardrails (GEN-6)', () => {
  it('warm-up is planned at 70 percent of tempo', () => {
    expect(warmUpTempo(100)).toBe(70);
    expect(warmUpTempo(115)).toBe(81);
    expect(warmUpTempo(50)).toBe(40);
    expect(warmUpTempo(undefined)).toBeUndefined();

    const items = library(4, 4);
    const { entries } = generateSession({ items, mode: 'practice', lengthMinutes: 30, now, seed: 3 });
    const byId = new Map(items.map((i) => [i.id, i]));
    expect(entries[0]?.warmUp).toBe(true);
    expect(byId.get(entries[0]?.itemId ?? '')?.status).toBe('known');
    expect(entries.slice(1).every((e) => e.warmUp === undefined)).toBe(true);

    const allLearning = generateSession({
      items: library(0, 4),
      mode: 'challenge',
      lengthMinutes: 15,
      now,
      seed: 3,
    });
    expect(allLearning.entries.some((e) => e.warmUp)).toBe(false);
  });

  it('warm-up does not lower the stored tempo', () => {
    const item = storedItem({ tempo: 100 });
    const played = applyOutcome(item, { outcome: 'done', tempoEnd: 70, warmUp: true }, now);
    expect(played.tempo).toBe(100);
    expect(played.lastPlayedAt).toBe(now.toISOString());
    const nudgedUp = applyOutcome(item, { outcome: 'done', tempoEnd: 104, warmUp: true }, now);
    expect(nudgedUp.tempo).toBe(104);
    const normal = applyOutcome(item, { outcome: 'done', tempoEnd: 70 }, now);
    expect(normal.tempo).toBe(70);
  });

  it('sessions of 45 minutes or more get one break after the middle item', () => {
    expect(breakAfterIndex(15, 3)).toBeUndefined();
    expect(breakAfterIndex(30, 6)).toBeUndefined();
    expect(breakAfterIndex(45, 9)).toBe(4);
    expect(breakAfterIndex(60, 12)).toBe(5);
    expect(breakAfterIndex(60, 1)).toBeUndefined();
  });

  it('tension holds the tempo suggestion next time', () => {
    const history = [
      entry({ itemId: 'a', tension: true, updatedAt: '2026-11-28T09:00:00.000Z' }),
      entry({ itemId: 'b', tension: true, updatedAt: '2026-11-20T09:00:00.000Z' }),
      entry({ itemId: 'b', updatedAt: '2026-11-25T09:00:00.000Z' }),
      entry({ itemId: 'c', sessionId: 'now', tension: true }),
    ];
    expect(hadTension(history, 'a', 'now')).toBe(true);
    expect(hadTension(history, 'b', 'now')).toBe(false);
    expect(hadTension(history, 'c', 'now')).toBe(false);
    expect(nailedSuggestion(112, { tension: true })).toBeUndefined();
    expect(nailedSuggestion(112)).toBe('Clean at 112. Try 116 next time.');
  });
});
