/**
 * The session generator (docs/architecture.md, "Session generator spec").
 * Pure: `now` and `seed` are passed in, so the same input always gives the
 * same session.
 */
import type { Item, ItemStatus, SessionLength, SessionMode, UUID } from './model';
import { createRng, shuffle, type Rng } from './random';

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

function pick(pool: readonly Item[], count: number, rng: Rng): Item[] {
  return shuffle(pool, rng).slice(0, count);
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
    rng,
  );
  const learning = pick(
    live.filter((i) => i.status === 'learning'),
    requested.learning,
    rng,
  );

  const plannedSeconds = slotMinutes * 60;
  const entries = shuffle([...known, ...learning], rng).map((item) => ({
    itemId: item.id,
    plannedSeconds,
  }));

  return {
    entries,
    requested,
    actual: { known: known.length, learning: learning.length },
  };
}
