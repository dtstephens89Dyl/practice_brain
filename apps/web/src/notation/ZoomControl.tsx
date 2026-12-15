import { SCORE_ZOOMS, stepZoom, type ScoreZoom } from './zoom';

/** The score row's "−  100%  +" keys (NOT-9), shared by notation and PDF scores. */
export function ZoomControl({
  zoom,
  onZoom,
  steps = SCORE_ZOOMS,
}: {
  zoom: ScoreZoom;
  onZoom: (direction: 1 | -1) => void;
  /** The zoom steps on offer (Focus goes to 200%, NOT-12). */
  steps?: readonly ScoreZoom[];
}) {
  return (
    <span className="score__zoom">
      <button
        type="button"
        className="key key--quiet"
        aria-label="Zoom out"
        disabled={zoom === stepZoom(zoom, -1, steps)}
        onClick={() => onZoom(-1)}
      >
        −
      </button>
      <span className="score__zoom-level" aria-live="polite">
        {zoom}%
      </span>
      <button
        type="button"
        className="key key--quiet"
        aria-label="Zoom in"
        disabled={zoom === stepZoom(zoom, 1, steps)}
        onClick={() => onZoom(1)}
      >
        +
      </button>
    </span>
  );
}
