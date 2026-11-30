import type { Item, ItemType, SessionEntry } from './model';
import { cleanTempo } from './progress';

type TableEntry = Pick<SessionEntry, 'itemId' | 'outcome' | 'tempoEnd' | 'updatedAt' | 'deletedAt'>;
type TableItem = Pick<
  Item,
  'id' | 'name' | 'type' | 'status' | 'tempo' | 'targetTempo' | 'deletedAt'
>;

/**
 * PRG-8: how close an item is to its goal, in whole percent, capped at 100.
 * Uses the clean tempo, or the working tempo before any Nailed rep.
 * Undefined without a target or any tempo.
 */
export function percentOfGoal(
  item: Pick<Item, 'id' | 'tempo' | 'targetTempo'>,
  entries: readonly TableEntry[],
): number | undefined {
  if (item.targetTempo === undefined || item.targetTempo <= 0) return undefined;
  const tempo = cleanTempo(entries, item.id) ?? item.tempo;
  if (tempo === undefined) return undefined;
  return Math.min(100, Math.round((tempo / item.targetTempo) * 100));
}

/** Average % of goal across Learning items with a target; undefined when there are none. */
export function averagePercentOfGoal(
  items: readonly TableItem[],
  entries: readonly TableEntry[],
): number | undefined {
  const percents = items
    .filter((i) => i.deletedAt === undefined && i.status === 'learning')
    .map((i) => percentOfGoal(i, entries))
    .filter((p): p is number => p !== undefined);
  if (percents.length === 0) return undefined;
  return Math.round(percents.reduce((a, b) => a + b, 0) / percents.length);
}

/** "Learning items at 78% of goal". */
export function goalHeadline(percent: number): string {
  return `Learning items at ${percent}% of goal`;
}

export interface ProgressRow<I extends TableItem = TableItem> {
  item: I;
  /** The working tempo, the item's `tempo`. */
  working?: number;
  /** The top (clean) tempo, PRG-5. */
  clean?: number;
  target?: number;
  percent?: number;
}

export type ProgressSort = 'goal' | 'name';

/**
 * One row per live item with a tempo, optionally of one type. Sorted by % of
 * goal, lowest first (items without a goal last), or by name.
 */
export function progressRows<I extends TableItem>(
  items: readonly I[],
  entries: readonly TableEntry[],
  options: { sort?: ProgressSort; type?: ItemType } = {},
): ProgressRow<I>[] {
  const byName = (a: ProgressRow<I>, b: ProgressRow<I>) =>
    a.item.name.localeCompare(b.item.name, undefined, { sensitivity: 'base' });
  const rows = items
    .filter(
      (i) =>
        i.deletedAt === undefined &&
        i.tempo !== undefined &&
        (options.type === undefined || i.type === options.type),
    )
    .map((item) => {
      const clean = cleanTempo(entries, item.id);
      const percent = percentOfGoal(item, entries);
      return {
        item,
        ...(item.tempo === undefined ? {} : { working: item.tempo }),
        ...(clean === undefined ? {} : { clean }),
        ...(item.targetTempo === undefined ? {} : { target: item.targetTempo }),
        ...(percent === undefined ? {} : { percent }),
      };
    });
  if ((options.sort ?? 'goal') === 'name') return rows.sort(byName);
  return rows.sort((a, b) => {
    if (a.percent === b.percent) return byName(a, b);
    if (a.percent === undefined) return 1;
    if (b.percent === undefined) return -1;
    return a.percent - b.percent;
  });
}
