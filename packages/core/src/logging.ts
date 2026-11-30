/**
 * Logging rules (docs/architecture.md, "Logging rules"): what a logged entry
 * changes on its item.
 */
import { keepsStoredTempo } from './guardrails';
import { keyAfterPlaying } from './keys';
import { dueAfter, nextInterval } from './review';
import type { Item, SessionEntry } from './model';

/** How much the wrap-up suggests adding after a clean (nailed) run. */
export const NAILED_STEP_BPM = 4;

/**
 * The item after an entry is logged.
 * - nailed, done, struggled: lastPlayedAt = now; tempo = tempoEnd and
 *   currentKey = key when present; lastNote = note when written.
 * - skipped: only lastNote changes (skipping is not playing).
 */
export function applyOutcome(
  item: Item,
  entry: Pick<SessionEntry, 'outcome' | 'tempoEnd' | 'key' | 'note' | 'warmUp'>,
  now: Date,
): Item {
  const next: Item = { ...item };
  if (entry.note !== undefined && entry.note.trim() !== '') next.lastNote = entry.note.trim();
  if (entry.outcome === undefined || entry.outcome === 'skipped') return next;
  next.lastPlayedAt = now.toISOString();
  // NOT-8: "Spot clean" shows in one session only.
  delete next.cleanSpots;
  // GEN-8: the review interval stretches or shrinks, and the item is due again after it.
  next.intervalDays = nextInterval(item, entry.outcome);
  next.dueAt = dueAfter(now, next.intervalDays);
  // A warm-up at 70% never lowers the stored tempo (GEN-6).
  if (entry.tempoEnd !== undefined && !keepsStoredTempo(item, entry)) next.tempo = entry.tempoEnd;
  // GEN-7: a rotating item moves on to the key after the one played.
  if (entry.key !== undefined) next.currentKey = keyAfterPlaying(item, entry.key);
  return next;
}

/** The fields applyOutcome may change, as a patch for the repository. */
export function outcomePatch(
  item: Item,
  entry: Pick<SessionEntry, 'outcome' | 'tempoEnd' | 'key' | 'note' | 'warmUp'>,
  now: Date,
): Pick<
  Item,
  'lastPlayedAt' | 'tempo' | 'currentKey' | 'lastNote' | 'intervalDays' | 'dueAt' | 'cleanSpots'
> {
  const next = applyOutcome(item, entry, now);
  return {
    lastPlayedAt: next.lastPlayedAt,
    tempo: next.tempo,
    currentKey: next.currentKey,
    lastNote: next.lastNote,
    intervalDays: next.intervalDays,
    dueAt: next.dueAt,
    cleanSpots: next.cleanSpots,
  };
}

/**
 * After a clean run: "Clean at 112. Try 116 next time." Undefined without a
 * tempo, or when the item was marked tense last time (GEN-6).
 */
export function nailedSuggestion(
  tempo: number | undefined,
  options: { tension?: boolean } = {},
): string | undefined {
  if (tempo === undefined || options.tension === true) return undefined;
  return `Clean at ${tempo}. Try ${tempo + NAILED_STEP_BPM} next time.`;
}
