/**
 * The session generator (docs/architecture.md, "Session generator spec").
 * Pure: `now` and `seed` are passed in, so the same input always gives the
 * same session.
 */
import type { Item, ItemStatus, Outcome, SessionEntry, SessionLength, SessionMode, UUID } from './model';
import { createRng, shuffle, type Rng } from './random';
import { STALE_DAYS, daysSincePlayed } from './staleness';

export const DEFAULT_SLOT_MINUTES = 5;

/** Share of slots given to Learning items, in percent, per mode. */
export const LEARNING_PERCENT: Readonly<Record<SessionMode, number>> = {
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
}

export interface Split {
  known: number;
  learning: number;
}

export interface GeneratedEntry {
  itemId: UUID;
  plannedSeconds: number;
}

export interface GenerateResult {
  entries: GeneratedEntry[];
  requested: Split;
  actual: Split;
  /** Set when a pool ran short. */
  shortfall?: { status: ItemStatus; available: number };
}

/** Slots in a session: whole slots of `slotMinutes` that fit in the length. */
export function slotCount(lengthMinutes: number, slotMinutes = DEFAULT_SLOT_MINUTES): number {
  return Math.floor(lengthMinutes / slotMinutes);
}

/** Known / Learning split for a mode: learning = round half up(slots × share). */
export function splitSlots(mode: SessionMode, slots: number): Split {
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
 * Picks `count` items from one pool: every stale item (14+ days, never played
 * counts as 30) first, most stale first; then a weighted draw from the rest.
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
    days: daysSincePlayed(item, input.now) ?? MAX_WEIGHT_DAYS,
    weight: itemWeight(item, input.now, input.lastOutcomes?.get(item.id)),
  }));
  const stale = rated.filter((r) => r.days >= STALE_DAYS).sort((a, b) => b.days - a.days);
  const fresh = rated.filter((r) => r.days < STALE_DAYS);
  const chosen = stale.slice(0, count).map((r) => r.item);
  return [...chosen, ...weightedDraw(fresh, count - chosen.length, rng)];
}

/** Position 0 is a Known warm-up when any Known item is chosen; the rest are shuffled. */
function order(known: readonly Item[], learning: readonly Item[], rng: Rng): Item[] {
  if (known.length === 0) return shuffle(learning, rng);
  const warmUpIndex = Math.floor(rng() * known.length);
  const warmUp = known[warmUpIndex] as Item;
  const rest = [...known.slice(0, warmUpIndex), ...known.slice(warmUpIndex + 1), ...learning];
  return [warmUp, ...shuffle(rest, rng)];
}

export function generateSession(input: GenerateInput): GenerateResult {
  const slotMinutes = input.slotMinutes ?? DEFAULT_SLOT_MINUTES;
  const slots = slotCount(input.lengthMinutes, slotMinutes);
  const requested = splitSlots(input.mode, slots);
  const rng = createRng(input.seed);

  const live = input.items.filter((i) => i.deletedAt === undefined);
  const known = pick(
    live.filter((i) => i.status === 'known'),
    requested.known,
    input,
    rng,
  );
  const learning = pick(
    live.filter((i) => i.status === 'learning'),
    requested.learning,
    input,
    rng,
  );

  const plannedSeconds = slotMinutes * 60;
  const entries = order(known, learning, rng).map((item) => ({
    itemId: item.id,
    plannedSeconds,
  }));

  return {
    entries,
    requested,
    actual: { known: known.length, learning: learning.length },
  };
}
