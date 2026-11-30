import { describe, expect, it } from 'vitest';
import type { Outcome, SessionEntry } from '../src/model';
import { cleanTempo, gainLabel, tempoGain, tempoHistory, totalTempoGain } from '../src/progress';

const NOW = new Date('2026-11-30T12:00:00Z');
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

let seq = 0;
function played(
  itemId: string,
  day: number,
  tempoStart: number,
  tempoEnd: number,
  outcome: Outcome = 'done',
): SessionEntry {
  seq += 1;
  return {
    id: `e${seq}`,
    sessionId: `s${seq}`,
    itemId,
    position: 0,
    plannedSeconds: 300,
    outcome,
    tempoStart,
    tempoEnd,
    createdAt: daysAgo(day),
    updatedAt: daysAgo(day),
  };
}

describe('tempo gains', () => {
  it('tempo gain uses clean tempo', () => {
    const entries = [
      played('dorian', 40, 90, 96, 'nailed'), // clean before the period: 96
      played('dorian', 20, 100, 104, 'done'),
      played('dorian', 10, 104, 108, 'nailed'),
      played('dorian', 2, 108, 120, 'struggled'), // a hopeful nudge, not clean
      played('dorian', 1, 108, 106, 'nailed'),
      played('spider', 50, 60, 70, 'nailed'),
      played('spider', 5, 70, 80, 'nailed'),
      played('fresh', 3, 60, 80, 'nailed'), // no clean tempo before the period
    ];
    const from = new Date(NOW.getTime() - 30 * 86_400_000);
    expect(tempoGain(entries, 'dorian', from, NOW)).toBe(12);
    expect(tempoGain(entries, 'fresh', from, NOW)).toBeUndefined();
    expect(tempoGain(entries, 'nothing', from, NOW)).toBeUndefined();
    const items = [
      { id: 'dorian', status: 'learning' as const },
      { id: 'fresh', status: 'learning' as const },
      { id: 'spider', status: 'known' as const }, // Known items don't count
    ];
    expect(totalTempoGain(items, entries, NOW)).toBe(12);
  });

  it('clean tempo is the highest nailed tempo', () => {
    const entries = [
      played('dorian', 9, 100, 104, 'nailed'),
      played('dorian', 5, 104, 112, 'nailed'),
      played('dorian', 1, 108, 108, 'nailed'),
    ];
    expect(cleanTempo(entries, 'dorian')).toBe(112);
    expect(cleanTempo(entries, 'dorian', new Date(NOW.getTime() - 6 * 86_400_000))).toBe(104);
    expect(cleanTempo(entries, 'nothing')).toBeUndefined();
  });

  it('done and struggled entries do not raise clean tempo', () => {
    const entries = [
      played('dorian', 9, 100, 104, 'nailed'),
      played('dorian', 5, 104, 120, 'done'),
      played('dorian', 3, 104, 124, 'struggled'),
      played('dorian', 2, 104, 200, 'skipped'),
    ];
    expect(cleanTempo(entries, 'dorian')).toBe(104);
    expect(cleanTempo(entries.slice(1), 'dorian')).toBeUndefined();
    const points = tempoHistory(entries, 'dorian');
    expect(points.map((p) => p.clean === true)).toEqual([true, false, false]);
  });

  it('sparkline uses the last 10 sessions', () => {
    const entries = Array.from({ length: 14 }, (_, i) =>
      played('dorian', 14 - i, 100 + i, 101 + i),
    );
    entries.push(played('dorian', 0, 200, 300, 'skipped'));
    const points = tempoHistory(entries, 'dorian');
    expect(points).toHaveLength(10);
    expect(points.map((p) => p.tempo)).toEqual([105, 106, 107, 108, 109, 110, 111, 112, 113, 114]);
  });

  it('labels gains with a triangle and a sign', () => {
    expect(gainLabel(12)).toBe('▲ +12');
    expect(gainLabel(-4)).toBe('▼ −4');
    expect(gainLabel(0)).toBe('0');
  });
});
