/**
 * Logging rules (docs/architecture.md, "Logging rules"): what a logged entry
 * changes on its item.
 */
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
  entry: Pick<SessionEntry, 'outcome' | 'tempoEnd' | 'key' | 'note'>,
  now: Date,
): Item {
  const next: Item = { ...item };
  if (entry.note !== undefined && entry.note.trim() !== '') next.lastNote = entry.note.trim();
  if (entry.outcome === undefined || entry.outcome === 'skipped') return next;
  next.lastPlayedAt = now.toISOString();
  if (entry.tempoEnd !== undefined) next.tempo = entry.tempoEnd;
  if (entry.key !== undefined) next.currentKey = entry.key;
  return next;
}

/** The fields applyOutcome may change, as a patch for the repository. */
export function outcomePatch(
  item: Item,
  entry: Pick<SessionEntry, 'outcome' | 'tempoEnd' | 'key' | 'note'>,
  now: Date,
): Pick<Item, 'lastPlayedAt' | 'tempo' | 'currentKey' | 'lastNote'> {
  const next = applyOutcome(item, entry, now);
  return {
    lastPlayedAt: next.lastPlayedAt,
    tempo: next.tempo,
    currentKey: next.currentKey,
    lastNote: next.lastNote,
  };
}

/** After a clean run: "Clean at 112. Try 116 next time." Undefined without a tempo. */
export function nailedSuggestion(tempo: number | undefined): string | undefined {
  if (tempo === undefined) return undefined;
  return `Clean at ${tempo}. Try ${tempo + NAILED_STEP_BPM} next time.`;
}
