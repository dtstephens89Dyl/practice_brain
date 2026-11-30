import { randomUUID } from 'node:crypto';
import type { NewItem, NewSession, RecordDeps } from '../src/index';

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
