import type { Item, ItemType, SessionEntry } from './model';
import { practiceSeconds } from './practiceTime';

export interface TypeBreakdown {
  type: ItemType;
  known: number;
  learning: number;
  /** Seconds practised this calendar month (local time), PRG-6's rule. */
  monthSeconds: number;
}

/** The Progress tab's card order. */
export const BREAKDOWN_TYPES: readonly ItemType[] = ['song', 'scale', 'lick', 'exercise'];

/** Midnight local time on the first of `now`'s month. */
export function monthStart(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

/**
 * PRG-9: one row per item type (songs, scales, licks, exercises): Known and
 * Learning counts over live items, and time practised this calendar month.
 */
export function typeBreakdown(
  items: readonly Pick<Item, 'id' | 'type' | 'status' | 'deletedAt'>[],
  entries: readonly Pick<
    SessionEntry,
    'itemId' | 'outcome' | 'actualSeconds' | 'updatedAt' | 'deletedAt'
  >[],
  now: Date,
): TypeBreakdown[] {
  // Deleted items keep their type for time already practised.
  const typeOf = new Map(items.map((i) => [i.id, i.type]));
  const from = monthStart(now);
  return BREAKDOWN_TYPES.map((type) => {
    const live = items.filter((i) => i.type === type && i.deletedAt === undefined);
    return {
      type,
      known: live.filter((i) => i.status === 'known').length,
      learning: live.filter((i) => i.status === 'learning').length,
      monthSeconds: practiceSeconds(
        entries.filter((e) => typeOf.get(e.itemId) === type),
        from,
      ),
    };
  });
}
