import { describe, expect, it } from 'vitest';
import type { Item, Outcome } from '../src/model';
import {
  averagePercentOfGoal,
  goalHeadline,
  percentOfGoal,
  progressRows,
} from '../src/progressTable';

const at = '2026-11-30T09:00:00.000Z';
const logged = (itemId: string, outcome: Outcome, tempoEnd: number) => ({
  itemId,
  outcome,
  tempoEnd,
  updatedAt: at,
});

type Row = Pick<Item, 'id' | 'name' | 'type' | 'status' | 'tempo' | 'targetTempo' | 'deletedAt'>;
const item = (id: string, over: Partial<Row> = {}): Row => ({
  id,
  name: id,
  type: 'scale',
  status: 'learning',
  tempo: 90,
  targetTempo: 120,
  ...over,
});

describe('progress table', () => {
  it('percent of goal uses clean tempo, else working tempo', () => {
    const dorian = item('dorian');
    expect(percentOfGoal(dorian, [])).toBe(75); // 90 of 120, nothing Nailed yet
    expect(percentOfGoal(dorian, [logged('dorian', 'done', 118)])).toBe(75);
    expect(percentOfGoal(dorian, [logged('dorian', 'nailed', 108)])).toBe(90);
    expect(percentOfGoal(dorian, [logged('dorian', 'nailed', 132)])).toBe(100); // capped
    expect(percentOfGoal(item('x', { targetTempo: undefined }), [])).toBeUndefined();
    expect(percentOfGoal(item('x', { tempo: undefined }), [])).toBeUndefined();
  });

  it('average percent of goal covers learning items with a target', () => {
    const items = [
      item('a', { tempo: 60 }), // 50%
      item('b', { tempo: 120 }), // 100%
      item('c', { status: 'known', tempo: 30 }), // Known: left out
      item('d', { targetTempo: undefined }), // no target: left out
      item('e', { tempo: 12, deletedAt: at }), // deleted: left out
    ];
    expect(averagePercentOfGoal(items, [])).toBe(75);
    expect(goalHeadline(75)).toBe('Learning items at 75% of goal');
    expect(averagePercentOfGoal([item('c', { status: 'known' })], [])).toBeUndefined();
  });

  it('lists items with a tempo, sorted and filtered', () => {
    const items = [
      item('Spider', { type: 'exercise', tempo: 100 }),
      item('A Dorian', { tempo: 60 }),
      item('Blues lick', { type: 'lick', targetTempo: undefined }),
      item('Song', { type: 'song', tempo: undefined }),
      item('B Dorian', { tempo: 60 }),
    ];
    const entries = [logged('Spider', 'nailed', 108)];
    const rows = progressRows(items, entries);
    expect(rows.map((r) => r.item.name)).toEqual(['A Dorian', 'B Dorian', 'Spider', 'Blues lick']);
    expect(rows[2]).toMatchObject({ working: 100, clean: 108, target: 120, percent: 90 });
    expect(progressRows(items, entries, { sort: 'name' }).map((r) => r.item.name)).toEqual([
      'A Dorian',
      'B Dorian',
      'Blues lick',
      'Spider',
    ]);
    expect(progressRows(items, entries, { type: 'exercise' }).map((r) => r.item.name)).toEqual([
      'Spider',
    ]);
  });
});
