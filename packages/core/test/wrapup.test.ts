import { describe, expect, it } from 'vitest';
import type { Item, SessionEntry } from '../src/model';
import { isReadyToMarkKnown, sessionsThisWeek } from '../src/progress';
import { tempoGainLine, wrapUpSummary } from '../src/wrapup';

const NOW = new Date('2026-11-30T10:00:00Z');
const stamp = (i: number) => new Date(NOW.getTime() - 1_000_000 + i * 1000).toISOString();

function item(id: string, over: Partial<Item> = {}): Item {
  return {
    id,
    name: id,
    type: 'scale',
    status: 'learning',
    keys: [],
    tags: [],
    lastPlayedAt: NOW.toISOString(),
    createdAt: stamp(0),
    updatedAt: stamp(0),
    ...over,
  };
}

let seq = 0;
function entry(itemId: string, over: Partial<SessionEntry> = {}): SessionEntry {
  seq += 1;
  return {
    id: `e${seq}`,
    sessionId: 's-now',
    itemId,
    position: seq,
    plannedSeconds: 300,
    createdAt: stamp(seq),
    updatedAt: stamp(seq),
    ...over,
  };
}

describe('wrap-up', () => {
  it('wrap-up summary totals minutes and tempo gains', () => {
    const entries = [
      entry('A Dorian', { outcome: 'done', actualSeconds: 330, tempoStart: 108, tempoEnd: 112 }),
      entry('Blues lick', { outcome: 'nailed', actualSeconds: 300, tempoStart: 90, tempoEnd: 90 }),
      entry('Spider', { outcome: 'struggled', actualSeconds: 290, tempoStart: 84, tempoEnd: 80 }),
      entry('Sweep', { outcome: 'skipped', actualSeconds: 20, tempoStart: 60, tempoEnd: 64 }),
      entry('Travis'), // never reached: the session ended early
    ];
    const items = ['A Dorian', 'Blues lick', 'Spider', 'Sweep', 'Travis'].map((n) => item(n));
    const summary = wrapUpSummary({ entries, allEntries: entries, items, now: NOW });
    expect(summary.minutesPlayed).toBe(15); // 920 s, skipped and unplayed left out
    expect(summary.tempoGains.map(tempoGainLine)).toEqual([
      'A Dorian 108 → 112 ▲4',
      'Spider 84 → 80 ▼4',
    ]);
    expect(summary.suggestions).toEqual(['Blues lick: Clean at 90. Try 94 next time.']);
  });

  it('lists due items to favour next time, most overdue first', () => {
    const entries = [entry('Played', { outcome: 'done', actualSeconds: 300 })];
    const items = [
      item('Played'),
      // Learning items start at a 2-day interval: Fresh isn't due yet.
      item('Fresh', { lastPlayedAt: '2026-11-29T10:00:00Z' }),
      item('Old', { lastPlayedAt: '2026-11-10T10:00:00Z' }),
      item('Never', { lastPlayedAt: undefined }),
      item('Gone', { lastPlayedAt: undefined, deletedAt: stamp(1) }),
    ];
    const summary = wrapUpSummary({ entries, allEntries: entries, items, now: NOW });
    expect(summary.favourNext.map((i) => i.name)).toEqual(['Old', 'Never']);
  });

  it('suggests marking Known after 3 sessions at goal', () => {
    const dorian = item('A Dorian', { targetTempo: 120 });
    const history = [
      entry('A Dorian', { sessionId: 's1', outcome: 'nailed', tempoEnd: 120 }),
      entry('A Dorian', { sessionId: 's2', outcome: 'nailed', tempoEnd: 124 }),
      entry('A Dorian', { sessionId: 's3', outcome: 'skipped', tempoEnd: 100 }),
    ];
    const today = entry('A Dorian', { outcome: 'nailed', tempoEnd: 120, actualSeconds: 300 });
    expect(isReadyToMarkKnown(dorian, history)).toBe(false);
    const summary = wrapUpSummary({
      entries: [today],
      allEntries: [...history, today],
      items: [dorian],
      now: NOW,
    });
    expect(summary.readyToMarkKnown.map((i) => i.name)).toEqual(['A Dorian']);
    expect(isReadyToMarkKnown({ ...dorian, status: 'known' }, [...history, today])).toBe(false);
  });

  it('counts completed sessions this week', () => {
    const at = (iso: string, status: 'completed' | 'abandoned' = 'completed') => ({
      status,
      startedAt: iso,
    });
    const now = new Date(2026, 10, 30, 12); // Monday 30 Nov, local time
    expect(
      sessionsThisWeek(
        [
          at(new Date(2026, 10, 30, 8).toISOString()),
          at(new Date(2026, 10, 30, 9).toISOString(), 'abandoned'),
          at(new Date(2026, 10, 29, 20).toISOString()), // Sunday: last week
        ],
        now,
      ),
    ).toBe(1);
  });
});
