/**
 * Warm-up and break guardrails (GEN-6): an easy start, a break in long
 * sessions, and a way to flag tension.
 */
import { MAX_TEMPO } from './items';
import type { Item, SessionEntry, SessionLength, UUID } from './model';

export const WARM_UP_PERCENT = 70;
export const WARM_UP_MIN_TEMPO = 40;
export const BREAK_SECONDS = 120;
export const BREAK_MIN_LENGTH: SessionLength = 45;
export const BREAK_MESSAGE = 'Break. Shake out your hands.';
export const TENSION_REMINDER = 'Last time: tension. Stay loose.';

/** 70% of the item's tempo, rounded, never below 40. Undefined without a tempo. */
export function warmUpTempo(tempo: number | undefined): number | undefined {
  if (tempo === undefined) return undefined;
  return Math.min(MAX_TEMPO, Math.max(WARM_UP_MIN_TEMPO, Math.round((tempo * WARM_UP_PERCENT) / 100)));
}

/**
 * The entry index a break follows: the middle item of a 45- or 60-minute
 * session. Undefined for shorter sessions, or with fewer than two entries.
 */
export function breakAfterIndex(lengthMinutes: number, count: number): number | undefined {
  if (lengthMinutes < BREAK_MIN_LENGTH || count < 2) return undefined;
  return Math.floor((count - 1) / 2);
}

/** Whether the item's most recent logged entry (before this session) was marked tense. */
export function hadTension(
  entries: readonly SessionEntry[],
  itemId: UUID,
  excludeSessionId?: UUID,
): boolean {
  let latest: SessionEntry | undefined;
  for (const e of entries) {
    if (e.itemId !== itemId || e.outcome === undefined || e.deletedAt !== undefined) continue;
    if (e.sessionId === excludeSessionId) continue;
    if (latest === undefined || e.updatedAt > latest.updatedAt) latest = e;
  }
  return latest?.tension === true;
}

/** Warm-up logging keeps the stored tempo unless it was nudged above it. */
export function keepsStoredTempo(
  item: Pick<Item, 'tempo'>,
  entry: Pick<SessionEntry, 'warmUp' | 'tempoEnd'>,
): boolean {
  return (
    entry.warmUp === true &&
    item.tempo !== undefined &&
    entry.tempoEnd !== undefined &&
    entry.tempoEnd <= item.tempo
  );
}
