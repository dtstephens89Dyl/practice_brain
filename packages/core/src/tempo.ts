/** Tempo nudges in the session (SES-4). */
import { MAX_TEMPO, MIN_TEMPO } from './items';

export const TEMPO_STEP = 4;
/** First nudge on an item with no tempo sets this. */
export const START_TEMPO = 60;

/** One nudge up (+1) or down (−1): steps of 4 bpm, kept within 20–400. */
export function nudgeTempo(tempo: number | undefined, direction: 1 | -1): number {
  if (tempo === undefined) return START_TEMPO;
  return Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, tempo + direction * TEMPO_STEP));
}

/** True when the tempo has reached or passed the goal. */
export function atGoal(tempo: number | undefined, target: number | undefined): boolean {
  return tempo !== undefined && target !== undefined && tempo >= target;
}
