import { nailedSuggestion } from './logging';
import type { Item, SessionEntry, UUID } from './model';
import { milestoneCrossed, practiceSeconds } from './practiceTime';
import { isReadyToMarkKnown } from './progress';
import { isDue, overdueRatio } from './review';

export interface TempoGain {
  itemId: UUID;
  name: string;
  from: number;
  to: number;
  /** to − from; negative when the tempo came down. */
  change: number;
}

export interface WrapUpSummary {
  /** Whole minutes played, from logged entries that were not skipped. */
  minutesPlayed: number;
  /** Items whose tempo changed this session, in session order. */
  tempoGains: TempoGain[];
  /** Pencil suggestions after Nailed it: "Clean at 112. Try 116 next time." */
  suggestions: string[];
  /** Learning items from this session that are ready to mark Known. */
  readyToMarkKnown: Item[];
  /** Due items (not in this session) the next session will favour, most overdue first (GEN-8). */
  favourNext: Item[];
  /** PRG-7: the hours milestone this session passed, if any. */
  milestone?: number;
}

/** How many due items the wrap-up lists. */
export const FAVOUR_NEXT_LIMIT = 5;

/** "A Dorian 108 → 112 ▲4" (▼ when the tempo came down). */
export function tempoGainLine(gain: TempoGain): string {
  const arrow = gain.change >= 0 ? '▲' : '▼';
  return `${gain.name} ${gain.from} → ${gain.to} ${arrow}${Math.abs(gain.change)}`;
}

/**
 * The wrap-up for a session: what was played covers only logged entries, so
 * a session ended early leaves its unplayed entries out.
 */
export function wrapUpSummary(input: {
  /** This session's entries. */
  entries: readonly SessionEntry[];
  /** Every entry across sessions, for the Ready-to-mark-Known rule. */
  allEntries: readonly SessionEntry[];
  /** The library, including deleted items (deleted ones are never suggested). */
  items: readonly Item[];
  now: Date;
}): WrapUpSummary {
  const byId = new Map(input.items.map((i) => [i.id, i]));
  const played = [...input.entries]
    .sort((a, b) => a.position - b.position)
    .filter((e) => e.outcome !== undefined && e.outcome !== 'skipped');

  const seconds = played.reduce((sum, e) => sum + (e.actualSeconds ?? 0), 0);

  const tempoGains: TempoGain[] = [];
  const suggestions: string[] = [];
  for (const e of played) {
    const item = byId.get(e.itemId);
    if (item === undefined) continue;
    if (e.tempoStart !== undefined && e.tempoEnd !== undefined && e.tempoEnd !== e.tempoStart) {
      tempoGains.push({
        itemId: item.id,
        name: item.name,
        from: e.tempoStart,
        to: e.tempoEnd,
        change: e.tempoEnd - e.tempoStart,
      });
    }
    if (e.outcome === 'nailed') {
      const suggestion = nailedSuggestion(e.tempoEnd);
      if (suggestion !== undefined) suggestions.push(`${item.name}: ${suggestion}`);
    }
  }

  const readyToMarkKnown = played
    .map((e) => byId.get(e.itemId))
    .filter(
      (i): i is Item =>
        i !== undefined && i.deletedAt === undefined && isReadyToMarkKnown(i, input.allEntries),
    );

  const inSession = new Set(input.entries.map((e) => e.itemId));
  const favourNext = input.items
    .filter((i) => i.deletedAt === undefined && !inSession.has(i.id) && isDue(i, input.now))
    .sort((a, b) => overdueRatio(b, input.now) - overdueRatio(a, input.now))
    .slice(0, FAVOUR_NEXT_LIMIT);

  const milestone = sessionMilestone(input.entries, input.allEntries);

  return {
    ...(milestone === undefined ? {} : { milestone }),
    minutesPlayed: Math.round(seconds / 60),
    tempoGains,
    suggestions,
    readyToMarkKnown,
    favourNext,
  };
}

/**
 * PRG-7: the milestone a session passed, from the practice total before it
 * (other sessions' entries logged up to its last one) and after it. Worked out
 * the same way whenever the wrap-up is opened, so each milestone shows once.
 */
function sessionMilestone(
  entries: readonly SessionEntry[],
  allEntries: readonly SessionEntry[],
): number | undefined {
  const sessionId = entries[0]?.sessionId;
  const logged = entries.filter((e) => e.outcome !== undefined);
  if (sessionId === undefined || logged.length === 0) return undefined;
  const last = logged.reduce((max, e) => (e.updatedAt > max ? e.updatedAt : max), '');
  const before = practiceSeconds(
    allEntries.filter((e) => e.sessionId !== sessionId && e.updatedAt <= last),
  );
  return milestoneCrossed(before, before + practiceSeconds(entries));
}
