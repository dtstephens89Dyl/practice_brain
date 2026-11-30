import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { fromMemoryCount, normalizeItem, type SessionEntry } from '../src/index';
import { newItem, storedItem } from './fixtures';

function entry(itemId: string, o: Partial<SessionEntry>): SessionEntry {
  return {
    id: randomUUID(),
    sessionId: 's1',
    itemId,
    position: 0,
    plannedSeconds: 300,
    createdAt: '2026-11-20T09:00:00.000Z',
    updatedAt: '2026-11-20T09:00:00.000Z',
    ...o,
  };
}

describe('from memory (SES-11)', () => {
  it('counts items played from memory without a peek', () => {
    const score = { kind: 'alphatex', source: '5.3 7.3' } as const;
    const a = storedItem({ fromMemory: true, score });
    const b = storedItem({ fromMemory: true, score });
    const c = storedItem({ fromMemory: true, score });
    const d = storedItem({ fromMemory: true, score });
    const notMemory = storedItem({ score });
    const gone = storedItem({ fromMemory: true, score, deletedAt: '2026-11-21T09:00:00.000Z' });
    const entries = [
      entry(a.id, { outcome: 'nailed' }),
      entry(b.id, { outcome: 'done', peeked: true }),
      entry(c.id, { outcome: 'struggled', updatedAt: '2026-11-19T09:00:00.000Z' }),
      entry(c.id, { outcome: 'done' }),
      entry(c.id, { outcome: 'skipped', updatedAt: '2026-11-22T09:00:00.000Z' }),
      entry(d.id, { outcome: 'done', updatedAt: '2026-11-19T09:00:00.000Z' }),
      entry(d.id, { outcome: 'struggled' }),
      entry(notMemory.id, { outcome: 'nailed' }),
      entry(gone.id, { outcome: 'nailed' }),
    ];
    expect(fromMemoryCount([a, b, c, d, notMemory, gone], entries)).toEqual({
      played: 2,
      total: 4,
    });
  });

  it('from memory is dropped without a score', () => {
    expect('fromMemory' in normalizeItem(newItem({ fromMemory: true }))).toBe(false);
    const kept = normalizeItem(
      newItem({ fromMemory: true, score: { kind: 'alphatex', source: '5.3' } }),
    );
    expect(kept.fromMemory).toBe(true);
  });
});
