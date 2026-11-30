/**
 * The session generator (docs/architecture.md, "Session generator spec").
 * Pure: `now` and `seed` are passed in, so the same input always gives the
 * same session.
 */
import type {
  Item,
  ItemStatus,
  Outcome,
  SessionEntry,
  SessionFilters,
  SessionLength,
  SessionMode,
  UUID,
} from './model';
import { filterKey, filterShortMessage, hasFilters, matchesFilters } from './filters';
import { createRng, shuffle, type Rng } from './random';
import { isDue, overdueRatio, playedToday } from './review';
import { daysSincePlayed } from './staleness';

export const DEFAULT_SLOT_MINUTES = 5;

/** Share of slots given to Learning items, in percent, per mode. */
export type SplitMode = Exclude<SessionMode, 'mix'>;

/** Share of slots given to Learning items, in percent, per mode. Mix has no split. */
export const LEARNING_PERCENT: Readonly<Record<SplitMode, number>> = {
  'just-play': 0,
  practice: 40,
  challenge: 80,
};

export interface GenerateInput {
  /** Non-deleted library. Deleted items are ignored anyway. */
  items: readonly Item[];
  mode: SessionMode;
  lengthMinutes: SessionLength;
  now: Date;
  seed: number;
  slotMinutes?: number;
  /**
   * Each item's most recent logged outcome (see `latestOutcomes`). Items whose
   * last outcome was `struggled` are weighted 1.5×.
   */
  lastOutcomes?: ReadonlyMap<UUID, Outcome>;
  /** Only items matching these filters are drawn (GEN-10). */
  filters?: SessionFilters;
}

export interface Split {
  known: number;
  learning: number;
}

export interface GeneratedEntry {
  itemId: UUID;
  plannedSeconds: number;
  /** Position 0 when it is a Known item: played at 70% tempo (GEN-6). */
  warmUp?: true;
  /** With a key filter, the key to play it in: the first chosen key it has (GEN-10). */
  key?: string;
}

export interface GenerateResult {
  entries: GeneratedEntry[];
  requested: Split;
  actual: Split;
  /** Set when a pool ran short. */
  shortfall?: { status: ItemStatus; available: number };
  /** Set when filters were applied (GEN-10), for the shortfall message. */
  filtered?: true;
}

/** Slots in a session: whole slots of `slotMinutes` that fit in the length. */
export function slotCount(lengthMinutes: number, slotMinutes = DEFAULT_SLOT_MINUTES): number {
  return Math.floor(lengthMinutes / slotMinutes);
}

/** Known / Learning split for a mode: learning = round half up(slots × share). */
export function splitSlots(mode: SplitMode, slots: number): Split {
  const learning = Math.floor((slots * LEARNING_PERCENT[mode] + 50) / 100);
  return { known: slots - learning, learning };
}

/** Days used for weighting: never played counts as 30, and the cap is 30. */
export const MAX_WEIGHT_DAYS = 30;
export const STRUGGLED_MULTIPLIER = 1.5;

/** `1 + days` (days capped at 30, never played = 30), ×1.5 if last logged as struggled. */
export function itemWeight(item: Item, now: Date, lastOutcome?: Outcome): number {
  const days = Math.min(daysSincePlayed(item, now) ?? MAX_WEIGHT_DAYS, MAX_WEIGHT_DAYS);
  return (1 + days) * (lastOutcome === 'struggled' ? STRUGGLED_MULTIPLIER : 1);
}

/** Each item's most recent logged outcome, from its entries (latest session position wins). */
export function latestOutcomes(entries: readonly SessionEntry[]): Map<UUID, Outcome> {
  const latest = new Map<UUID, SessionEntry>();
  for (const e of entries) {
    if (e.outcome === undefined || e.deletedAt !== undefined) continue;
    const prev = latest.get(e.itemId);
    if (prev === undefined || e.updatedAt > prev.updatedAt) latest.set(e.itemId, e);
  }
  return new Map([...latest].map(([id, e]) => [id, e.outcome as Outcome]));
}

/** Draws `count` items without replacement, each draw proportional to weight. */
function weightedDraw(
  pool: readonly { item: Item; weight: number }[],
  count: number,
  rng: Rng,
): Item[] {
  const left = [...pool];
  const out: Item[] = [];
  while (out.length < count && left.length > 0) {
    const total = left.reduce((sum, c) => sum + c.weight, 0);
    let r = rng() * total;
    let i = 0;
    for (; i < left.length - 1; i++) {
      r -= (left[i] as { weight: number }).weight;
      if (r < 0) break;
    }
    out.push((left.splice(i, 1)[0] as { item: Item }).item);
  }
  return out;
}

/**
 * Picks `count` items from one pool (GEN-8): every due item first, most
 * overdue first (days overdue ÷ interval); then a weighted draw from the rest.
 * A Learning item already played today waits until tomorrow, unless the pool
 * would run short without it.
 */
function pick(
  pool: readonly Item[],
  count: number,
  input: GenerateInput,
  rng: Rng,
): Item[] {
  // Shuffle first so ties break by seed, not by library order.
  const rated = shuffle(pool, rng).map((item) => ({
    item,
    overdue: overdueRatio(item, input.now),
    weight: itemWeight(item, input.now, input.lastOutcomes?.get(item.id)),
  }));
  const resting = (r: (typeof rated)[number]) =>
    r.item.status === 'learning' && playedToday(r.item, input.now);
  const ready = rated.filter((r) => !resting(r));
  const due = ready.filter((r) => isDue(r.item, input.now)).sort((a, b) => b.overdue - a.overdue);
  const chosen = due.slice(0, count).map((r) => r.item);
  const rest = ready.filter((r) => !isDue(r.item, input.now));
  const drawn = weightedDraw(rest, count - chosen.length, rng);
  const short = count - chosen.length - drawn.length;
  return [...chosen, ...drawn, ...weightedDraw(rated.filter(resting), short, rng)];
}

/** Position 0 is a Known warm-up when any Known item is chosen; the rest are shuffled. */
function order(known: readonly Item[], learning: readonly Item[], rng: Rng): Item[] {
  if (known.length === 0) return shuffle(learning, rng);
  const warmUpIndex = Math.floor(rng() * known.length);
  const warmUp = known[warmUpIndex] as Item;
  const rest = [...known.slice(0, warmUpIndex), ...known.slice(warmUpIndex + 1), ...learning];
  return [warmUp, ...shuffle(rest, rng)];
}

/**
 * How many items each pool gives. A pool with too few items gives all it has,
 * and the other pool fills the gap, except in Just Play, which never adds
 * Learning items and so returns a shorter session.
 */
export function fillSplit(
  mode: SessionMode,
  requested: Split,
  available: Split,
): { actual: Split; shortfall?: GenerateResult['shortfall'] } {
  if (mode === 'just-play') {
    const known = Math.min(requested.known, available.known);
    return {
      actual: { known, learning: 0 },
      ...(available.known < requested.known
        ? { shortfall: { status: 'known' as const, available: available.known } }
        : {}),
    };
  }
  const learningGap = Math.max(0, requested.learning - available.learning);
  const knownGap = Math.max(0, requested.known - available.known);
  const actual = {
    known: Math.min(available.known, requested.known + learningGap),
    learning: Math.min(available.learning, requested.learning + knownGap),
  };
  if (learningGap > 0) {
    return { actual, shortfall: { status: 'learning', available: available.learning } };
  }
  if (knownGap > 0) {
    return { actual, shortfall: { status: 'known', available: available.known } };
  }
  return { actual };
}

export function generateSession(input: GenerateInput): GenerateResult {
  const slotMinutes = input.slotMinutes ?? DEFAULT_SLOT_MINUTES;
  const slots = slotCount(input.lengthMinutes, slotMinutes);
  const rng = createRng(input.seed);
  const plannedSeconds = slotMinutes * 60;
  const live = input.items.filter(
    (i) => i.deletedAt === undefined && matchesFilters(i, input.filters),
  );
  const filtered = hasFilters(input.filters) ? { filtered: true as const } : {};

  if (input.mode === 'mix') {
    return { ...mixSession(input, live, slots, plannedSeconds, rng), ...filtered };
  }
  const requested = splitSlots(input.mode, slots);

  const knownPool = live.filter((i) => i.status === 'known');
  const learningPool = live.filter((i) => i.status === 'learning');
  const { actual, shortfall } = fillSplit(input.mode, requested, {
    known: knownPool.length,
    learning: learningPool.length,
  });

  const known = pick(knownPool, actual.known, input, rng);
  const learning = pick(learningPool, actual.learning, input, rng);

  const entries = toEntries(order(known, learning, rng), plannedSeconds, input.filters);
  return { entries, requested, actual, ...(shortfall ? { shortfall } : {}), ...filtered };
}

function toEntries(
  items: readonly Item[],
  plannedSeconds: number,
  filters: SessionFilters | undefined,
): GeneratedEntry[] {
  return items.map((item, position) => {
    const key = filterKey(item, filters);
    return {
      itemId: item.id,
      plannedSeconds,
      ...(position === 0 && item.status === 'known' ? { warmUp: true as const } : {}),
      ...(key === undefined ? {} : { key }),
    };
  });
}

/**
 * Mix (GEN-9): every slot comes from the whole library with the same due and
 * weighting rules, then a Known warm-up opens when any Known item was drawn.
 * `actual` counts what was drawn; `requested` puts any empty slots on the
 * Learning side, so a small library reads "Only 4 items in your library".
 */
function mixSession(
  input: GenerateInput,
  live: readonly Item[],
  slots: number,
  plannedSeconds: number,
  rng: Rng,
): GenerateResult {
  const chosen = pick(live, Math.min(slots, live.length), input, rng);
  const known = chosen.filter((i) => i.status === 'known');
  const learning = chosen.filter((i) => i.status === 'learning');
  const actual = { known: known.length, learning: learning.length };
  const requested = { known: known.length, learning: slots - known.length };
  const entries = toEntries(order(known, learning, rng), plannedSeconds, input.filters);
  return {
    entries,
    requested,
    actual,
    ...(chosen.length < slots
      ? { shortfall: { status: 'learning' as const, available: learning.length } }
      : {}),
  };
}

export const MODE_LABELS: Readonly<Record<SessionMode, string>> = {
  'just-play': 'Just Play',
  practice: 'Practice',
  challenge: 'Challenge',
  mix: 'Mix',
};

const STATUS_WORDS: Readonly<Record<ItemStatus, string>> = { known: 'Known', learning: 'Learning' };

const itemCount = (n: number, word?: string) =>
  `${n} ${word === undefined ? '' : `${word} `}item${n === 1 ? '' : 's'}`;

/**
 * The Setup screen's note when the library is too small for the mode, e.g.
 * "Only 1 Learning item. Challenge will be 67/33 today." Undefined when the
 * session is as requested or empty (the empty state covers that).
 */
export function shortfallMessage(
  result: GenerateResult,
  mode: SessionMode,
  slotMinutes = DEFAULT_SLOT_MINUTES,
): string | undefined {
  const { shortfall, entries, actual, requested } = result;
  if (shortfall === undefined || entries.length === 0) return undefined;
  const slots = requested.known + requested.learning;
  const minutes = entries.length * slotMinutes;
  // GEN-10: with filters, a short session is about the filters, not the library.
  if (result.filtered === true && entries.length < slots) return filterShortMessage(entries.length);
  const status = STATUS_WORDS[shortfall.status];
  if (mode === 'just-play') {
    return `Only ${itemCount(shortfall.available, status)}, so this session is ${minutes} minutes.`;
  }
  if (entries.length < slots) {
    return `Only ${itemCount(entries.length)} in your library, so this session is ${minutes} minutes.`;
  }
  const knownPercent = Math.round((actual.known / entries.length) * 100);
  return `Only ${itemCount(shortfall.available, status)}. ${MODE_LABELS[mode]} will be ${knownPercent}/${100 - knownPercent} today.`;
}
