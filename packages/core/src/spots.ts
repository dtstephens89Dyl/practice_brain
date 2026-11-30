/**
 * Problem spots (NOT-6): a few bars of an item's score that become their own
 * Learning item, listed under the parent.
 */
import type { Item, ItemPatch, ItemType, NewItem, SpotBars, UUID } from './model';

/** A spot starts this much slower than its parent. */
export const SPOT_SLOWER_PERCENT = 20;

export const SPOT_MESSAGES = {
  bars: 'Choose a start bar and an end bar after it.',
} as const;

/** "bars 9–12", or "bar 9" for one bar. */
export function barsLabel(bars: SpotBars): string {
  return bars.start === bars.end ? `bar ${bars.start}` : `bars ${bars.start}–${bars.end}`;
}

/** "Song name · bars 9–12". */
export function spotName(parentName: string, bars: SpotBars): string {
  return `${parentName} · ${barsLabel(bars)}`;
}

/** Whole bar numbers from 1, start no later than end, within `barCount` when known. */
export function validBars(bars: SpotBars, barCount?: number): boolean {
  const { start, end } = bars;
  if (!Number.isInteger(start) || !Number.isInteger(end)) return false;
  if (start < 1 || end < start) return false;
  return barCount === undefined || end <= barCount;
}

/** Puts a dragged range in order: dragging right to left gives the same bars. */
export function orderBars(a: number, b: number): SpotBars {
  return { start: Math.min(a, b), end: Math.max(a, b) };
}

/**
 * The new spot: a Learning item of the parent's type with its key, tonality,
 * genre, tags, score and target, and a tempo 20% below the parent's.
 */
export function makeSpot(
  parent: Pick<
    Item,
    | 'id'
    | 'name'
    | 'type'
    | 'keys'
    | 'currentKey'
    | 'tonality'
    | 'genre'
    | 'tags'
    | 'score'
    | 'tempo'
    | 'targetTempo'
  >,
  bars: SpotBars,
): NewItem {
  const spot: NewItem = {
    name: spotName(parent.name, bars),
    type: parent.type,
    status: 'learning',
    keys: [...parent.keys],
    tags: [...parent.tags],
    parentId: parent.id,
    bars: { ...bars },
  };
  if (parent.currentKey !== undefined) spot.currentKey = parent.currentKey;
  if (parent.tonality !== undefined) spot.tonality = parent.tonality;
  if (parent.genre !== undefined) spot.genre = parent.genre;
  if (parent.score !== undefined) spot.score = parent.score;
  if (parent.targetTempo !== undefined) spot.targetTempo = parent.targetTempo;
  if (parent.tempo !== undefined)
    spot.tempo = Math.round((parent.tempo * (100 - SPOT_SLOWER_PERCENT)) / 100);
  return spot;
}

/** A parent's live spots, in bar order. */
export function spotsOf<I extends Pick<Item, 'parentId' | 'bars' | 'deletedAt'>>(
  items: readonly I[],
  parentId: UUID,
): I[] {
  return items
    .filter((i) => i.parentId === parentId && i.deletedAt === undefined)
    .sort((a, b) => (a.bars?.start ?? 0) - (b.bars?.start ?? 0));
}

/**
 * The library list with each spot moved to just under its parent (in bar
 * order). A spot whose parent isn't in the list keeps its place.
 */
export function nestSpots<I extends Pick<Item, 'id' | 'parentId' | 'bars' | 'deletedAt'>>(
  items: readonly I[],
): I[] {
  const shown = new Set(items.map((i) => i.id));
  const nested = (i: I) => i.parentId !== undefined && shown.has(i.parentId);
  const out: I[] = [];
  for (const item of items) {
    if (nested(item)) continue;
    out.push(item);
    out.push(...spotsOf(items, item.id).filter(nested));
  }
  return out;
}

const WHOLE: Record<ItemType, string> = {
  song: 'song',
  scale: 'scale',
  lick: 'lick',
  exercise: 'exercise',
};

/**
 * NOT-8, on the wrap-up for a spot ready to mark Known: "Bars 9–12 are clean
 * at goal. Play them in the full song next time."
 */
export function spotCleanLine(spot: Pick<Item, 'type' | 'bars'>): string | undefined {
  if (spot.bars === undefined) return undefined;
  const one = spot.bars.start === spot.bars.end;
  const label = barsLabel(spot.bars);
  const bars = label.charAt(0).toUpperCase() + label.slice(1);
  return `${bars} ${one ? 'is' : 'are'} clean at goal. Play ${one ? 'it' : 'them'} in the full ${WHOLE[spot.type]} next time.`;
}

/**
 * NOT-8: the parent's patch when one of its spots is marked Known, so its next
 * session says so. Empty when the spot is already listed.
 */
export function cleanSpotPatch(
  parent: Pick<Item, 'cleanSpots'>,
  spot: Pick<Item, 'bars'>,
): ItemPatch {
  if (spot.bars === undefined) return {};
  const bars = spot.bars;
  const listed = parent.cleanSpots ?? [];
  if (listed.some((b) => b.start === bars.start && b.end === bars.end)) return {};
  return { cleanSpots: [...listed, { ...bars }].sort((a, b) => a.start - b.start) };
}

/** NOT-8, the parent's note zone: "Spot clean: bars 9–12" (more joined with " · "). */
export function cleanSpotNote(item: Pick<Item, 'cleanSpots'>): string | undefined {
  if (item.cleanSpots === undefined || item.cleanSpots.length === 0) return undefined;
  return `Spot clean: ${item.cleanSpots.map(barsLabel).join(' · ')}`;
}
