import { chartChords, viewChart } from '@practice-brain/core';
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { ChordStrip } from './ChordStrip';
import { ZoomControl } from '../notation/ZoomControl';
import { CHART_ZOOM_KEY, readZoom, stepZoom, writeZoom, type ScoreZoom } from '../notation/zoom';
import { ChartView } from './ChartView';

/** CHD-4: whether the diagram strip shows, remembered on this device. */
export const CHART_DIAGRAMS_KEY = 'practice-brain:chart-diagrams';

function readDiagrams(): boolean {
  try {
    return localStorage.getItem(CHART_DIAGRAMS_KEY) !== 'off';
  } catch {
    return true;
  }
}

function writeDiagrams(on: boolean): void {
  try {
    localStorage.setItem(CHART_DIAGRAMS_KEY, on ? 'on' : 'off');
  } catch {
    // Blocked storage: the choice just isn't remembered.
  }
}

interface Pages {
  index: number;
  count: number;
}

/** The width of one page of columns, gap included; 0 before layout (or in tests). */
function pitch(area: HTMLElement): number {
  const gap = parseFloat(getComputedStyle(area).columnGap) || 0;
  return area.clientWidth > 0 ? area.clientWidth + gap : 0;
}

function measure(area: HTMLElement): Pages {
  const step = pitch(area);
  if (step === 0) return { index: 0, count: 1 };
  const gap = step - area.clientWidth;
  return {
    index: Math.round(area.scrollLeft / step),
    count: Math.max(1, Math.round((area.scrollWidth + gap) / step)),
  };
}

/**
 * A chord chart on the session screen (CHD-2): stand-size type in columns
 * (two on a wide window, one on a narrow one) that flow into pages. ↑ / ↓
 * press Previous / Next page, so the chart moves a page at a time inside its
 * own area and the page itself never scrolls. "−" / "+" zoom 75–150%.
 */
export function SessionChart({
  source,
  label,
  controls,
  play,
  voicings,
  onVoicing,
}: {
  source: string;
  label: string;
  /** CHD-3: the entry's key, the song's capo and tonality. */
  play?: { key?: string; capo?: number; tonality?: 'major' | 'minor' };
  /** Keys shown first on the chart's row (the Chart and Score toggles). */
  controls?: ReactNode;
  /** CHD-4: the song's chosen voicings, and saving a new choice. */
  voicings?: Readonly<Record<string, number>>;
  onVoicing?: (chord: string, voicing: number) => void;
}) {
  const [diagrams, setDiagrams] = useState(readDiagrams);
  const { key, capo, tonality } = play ?? {};
  /** The chords as fingered (after transpose and capo), once each, in order. */
  const chords = useMemo(
    () => chartChords(viewChart(source, { key, capo, tonality }).chart),
    [source, key, capo, tonality],
  );
  function toggleDiagrams() {
    writeDiagrams(!diagrams);
    setDiagrams(!diagrams);
  }
  const [zoom, setZoom] = useState<ScoreZoom>(() => readZoom(CHART_ZOOM_KEY));
  const [pages, setPages] = useState<Pages>({ index: 0, count: 1 });
  const area = useRef<HTMLDivElement>(null);

  const update = useCallback(() => {
    if (area.current !== null) setPages(measure(area.current));
  }, []);

  useLayoutEffect(() => {
    const el = area.current;
    if (el === null) return;
    // A zoom or resize reflows the columns: go back to the first page.
    el.scrollLeft = 0;
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      el.scrollLeft = 0;
      update();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [zoom, source, update, diagrams]);

  function turn(direction: 1 | -1) {
    const el = area.current;
    if (el === null) return;
    const { index, count } = measure(el);
    const next = Math.max(0, Math.min(count - 1, index + direction));
    el.scrollLeft = next * pitch(el);
    update();
  }

  function onZoom(direction: 1 | -1) {
    const next = stepZoom(zoom, direction);
    writeZoom(next, CHART_ZOOM_KEY);
    setZoom(next);
  }

  return (
    <div className="chart-session" style={{ '--chart-zoom': String(zoom / 100) } as CSSProperties}>
      <div className="score__controls">
        {controls}
        {chords.length > 0 && (
          <button
            type="button"
            className="key key--quiet chart__diagrams-toggle"
            aria-pressed={diagrams}
            onClick={toggleDiagrams}
          >
            Diagrams
          </button>
        )}
        <ZoomControl zoom={zoom} onZoom={onZoom} />
        {pages.count > 1 && (
          <span className="chart__pages">
            <button
              type="button"
              className="key key--quiet"
              aria-label="Previous page"
              disabled={pages.index === 0}
              onClick={() => turn(-1)}
            >
              ↑
            </button>
            <span className="chart__page">
              Page {pages.index + 1} of {pages.count}
            </span>
            <button
              type="button"
              className="key key--quiet"
              aria-label="Next page"
              disabled={pages.index >= pages.count - 1}
              onClick={() => turn(1)}
            >
              ↓
            </button>
          </span>
        )}
      </div>
      <div className="chart__viewport" ref={area}>
        {/* The diagrams open the chart's first page and flow into pages with it, so none is cut off. */}
        {diagrams && <ChordStrip chords={chords} voicings={voicings} onVoicing={onVoicing} />}
        <ChartView source={source} label={label} play={play} />
      </div>
    </div>
  );
}
