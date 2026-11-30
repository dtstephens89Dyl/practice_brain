/** The tempo ladder in the session (SES-4, SES-12). */
import { MAX_TEMPO, MIN_TEMPO } from './items';

/** "Clean +4": a clean rep climbs this much. */
export const LADDER_UP = 4;
/** "Miss −8": a miss drops back this much. */
export const LADDER_DOWN = 8;
/** First nudge on an item with no tempo sets this. */
export const START_TEMPO = 60;

/** Clean (+1) climbs 4 bpm, miss (−1) drops 8, kept within 20–400. */
export function nudgeTempo(tempo: number | undefined, direction: 1 | -1): number {
  if (tempo === undefined) return START_TEMPO;
  return Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, tempo + (direction === 1 ? LADDER_UP : -LADDER_DOWN)));
}

/** True when the tempo has reached or passed the goal. */
export function atGoal(tempo: number | undefined, target: number | undefined): boolean {
  return tempo !== undefined && target !== undefined && tempo >= target;
}

/** alphaTab's playback speed is kept within this range. */
export const MIN_PLAYBACK_SPEED = 0.25;
export const MAX_PLAYBACK_SPEED = 4;

/**
 * Playback speed for a score so it sounds at the item's tempo: item tempo over
 * the score's own tempo. Full speed when either is unknown.
 */
export function playbackSpeed(
  itemTempo: number | undefined,
  scoreTempo: number | undefined,
): number {
  if (itemTempo === undefined || scoreTempo === undefined || scoreTempo <= 0) return 1;
  return Math.min(MAX_PLAYBACK_SPEED, Math.max(MIN_PLAYBACK_SPEED, itemTempo / scoreTempo));
}
