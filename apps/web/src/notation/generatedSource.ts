import { isScaleId, isScaleKey, scaleTex, type ScoreRef } from '@practice-brain/core';
import type { ScoreSource } from './ScoreView';

/** alphaTex for a generated scale; undefined if its settings are not ones the generator knows. */
export function generatedSource(
  score: Extract<ScoreRef, { kind: 'generated-scale' }>,
): ScoreSource | undefined {
  if (!isScaleId(score.scale) || !isScaleKey(score.key)) return undefined;
  try {
    return { kind: 'tex', tex: scaleTex(score.scale, score.key, score.position, score.system) };
  } catch {
    return undefined;
  }
}
