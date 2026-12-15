import { useState } from 'react';

/** Score zoom steps in percent (NOT-9). 100% is the default. */
export const SCORE_ZOOMS = [75, 100, 125, 150] as const;

/** NOT-12: Focus zooms further, up to 200%. */
export const FOCUS_ZOOMS = [75, 100, 125, 150, 175, 200] as const;

/** A zoom in percent, one of the steps above. */
export type ScoreZoom = (typeof FOCUS_ZOOMS)[number];

export const SCORE_ZOOM_KEY = 'practice-brain:score-zoom';

/** CHD-2: a chord chart's zoom is remembered apart from the score's. */
export const CHART_ZOOM_KEY = 'practice-brain:chart-zoom';

/** NOT-12: Focus remembers its own zoom, apart from the sheet's. */
export const FOCUS_ZOOM_KEY = 'practice-brain:focus-zoom';

/** The zoom saved on this device, or 100%. */
export function readZoom(
  key: string = SCORE_ZOOM_KEY,
  steps: readonly number[] = key === FOCUS_ZOOM_KEY ? FOCUS_ZOOMS : SCORE_ZOOMS,
): ScoreZoom {
  try {
    const saved = Number(localStorage.getItem(key));
    return steps.includes(saved) ? (saved as ScoreZoom) : 100;
  } catch {
    return 100;
  }
}

export function writeZoom(zoom: ScoreZoom, key: string = SCORE_ZOOM_KEY): void {
  try {
    localStorage.setItem(key, String(zoom));
  } catch {
    // Private mode or blocked storage: the zoom just isn't remembered.
  }
}

/** The next zoom step in `direction`, staying within the steps (75–150% by default). */
export function stepZoom(
  zoom: ScoreZoom,
  direction: 1 | -1,
  steps: readonly ScoreZoom[] = SCORE_ZOOMS,
): ScoreZoom {
  const i = steps.indexOf(zoom) + direction;
  return steps[Math.max(0, Math.min(steps.length - 1, i))] as ScoreZoom;
}

/**
 * A sheet's zoom: its own (saved under `key`, 75–150%) or, while Focus is
 * open, Focus's (saved under FOCUS_ZOOM_KEY, 75–200%). Each is remembered
 * apart, so a big Focus zoom never blows up the normal sheet (NOT-12).
 */
export function useSheetZoom(key: string, focus = false) {
  const [sheet, setSheet] = useState<ScoreZoom>(() => readZoom(key));
  const [full, setFull] = useState<ScoreZoom>(() => readZoom(FOCUS_ZOOM_KEY));
  const steps: readonly ScoreZoom[] = focus ? FOCUS_ZOOMS : SCORE_ZOOMS;
  const zoom = focus ? full : sheet;
  function change(direction: 1 | -1) {
    const next = stepZoom(zoom, direction, steps);
    writeZoom(next, focus ? FOCUS_ZOOM_KEY : key);
    if (focus) setFull(next);
    else setSheet(next);
  }
  return { zoom, steps, change };
}
