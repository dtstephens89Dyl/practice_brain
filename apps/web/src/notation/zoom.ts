/** Score zoom steps in percent (NOT-9). 100% is the default. */
export const SCORE_ZOOMS = [75, 100, 125, 150] as const;
export type ScoreZoom = (typeof SCORE_ZOOMS)[number];

export const SCORE_ZOOM_KEY = 'practice-brain:score-zoom';

/** CHD-2: a chord chart's zoom is remembered apart from the score's. */
export const CHART_ZOOM_KEY = 'practice-brain:chart-zoom';

/** The zoom saved on this device, or 100%. */
export function readZoom(key: string = SCORE_ZOOM_KEY): ScoreZoom {
  try {
    const saved = Number(localStorage.getItem(key));
    return (SCORE_ZOOMS as readonly number[]).includes(saved) ? (saved as ScoreZoom) : 100;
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

/** The next zoom step in `direction`, staying within 75–150%. */
export function stepZoom(zoom: ScoreZoom, direction: 1 | -1): ScoreZoom {
  const i = SCORE_ZOOMS.indexOf(zoom) + direction;
  return SCORE_ZOOMS[Math.max(0, Math.min(SCORE_ZOOMS.length - 1, i))] as ScoreZoom;
}
