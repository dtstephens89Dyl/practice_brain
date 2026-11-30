import { randomUUID } from 'node:crypto';
import type { Item, NewItem, NewSession, RecordDeps } from '../src/index';

/** A clock that starts at a fixed time and moves on one second per call. */
export function steppingClock(start = '2026-11-30T09:00:00.000Z', stepMs = 1000) {
  let t = Date.parse(start);
  const now = () => {
    const d = new Date(t);
    t += stepMs;
    return d;
  };
  return now;
}

export function testDeps(clock = steppingClock()): RecordDeps {
  return { now: clock, newId: () => randomUUID() };
}

export function newItem(overrides: Partial<NewItem> = {}): NewItem {
  return {
    name: 'A Dorian, position 5',
    type: 'scale',
    status: 'learning',
    keys: ['A', 'D'],
    currentKey: 'A',
    tempo: 96,
    targetTempo: 120,
    tags: ['alt picking'],
    ...overrides,
  };
}

export function newSession(overrides: Partial<NewSession> = {}): NewSession {
  return {
    mode: 'practice',
    lengthMinutes: 30,
    seed: 42,
    status: 'in-progress',
    startedAt: '2026-11-30T09:00:00.000Z',
    ...overrides,
  };
}

let itemCounter = 0;

/** A stored item for generator tests. `daysAgo` sets lastPlayedAt relative to `now`. */
export function storedItem(
  overrides: Partial<Item> & { daysAgo?: number; now?: Date } = {},
): Item {
  const { daysAgo, now = new Date('2026-11-30T09:00:00.000Z'), ...rest } = overrides;
  itemCounter += 1;
  const id = rest.id ?? `item-${String(itemCounter).padStart(4, '0')}`;
  return {
    id,
    name: rest.name ?? id,
    type: 'scale',
    status: 'known',
    keys: [],
    tags: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...(daysAgo === undefined
      ? {}
      : { lastPlayedAt: new Date(now.getTime() - daysAgo * 86_400_000).toISOString() }),
    ...rest,
  };
}

/** `known` Known items and `learning` Learning items. */
export function library(known: number, learning: number, extra: Partial<Item> = {}): Item[] {
  return [
    ...Array.from({ length: known }, () => storedItem({ status: 'known', ...extra })),
    ...Array.from({ length: learning }, () => storedItem({ status: 'learning', ...extra })),
  ];
}
