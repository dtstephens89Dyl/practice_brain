import { stepZoom, type ScoreZoom } from './zoom';

/** The score row's "−  100%  +" keys (NOT-9), shared by notation and PDF scores. */
export function ZoomControl({
  zoom,
  onZoom,
}: {
  zoom: ScoreZoom;
  onZoom: (direction: 1 | -1) => void;
}) {
  return (
    <span className="score__zoom">
      <button
        type="button"
        className="key key--quiet"
        aria-label="Zoom out"
        disabled={zoom === stepZoom(zoom, -1)}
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
        disabled={zoom === stepZoom(zoom, 1)}
        onClick={() => onZoom(1)}
      >
        +
      </button>
    </span>
  );
}
