import {
  SCROLL_SPEED,
  chartChords,
  scrollSpeed,
  viewChart,
} from "@practice-brain/core";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ChordStrip } from "./ChordStrip";
import { ZoomControl } from "../notation/ZoomControl";
import { CHART_ZOOM_KEY, useSheetZoom } from "../notation/zoom";
import { SheetControls, type SheetFocus } from "../notation/SheetControls";
import { ChartView } from "./ChartView";

/** CHD-4: whether the diagram strip shows, remembered on this device. */
export const CHART_DIAGRAMS_KEY = "practice-brain:chart-diagrams";

function readDiagrams(): boolean {
  try {
    return localStorage.getItem(CHART_DIAGRAMS_KEY) !== "off";
  } catch {
    return true;
  }
}

function writeDiagrams(on: boolean): void {
  try {
    localStorage.setItem(CHART_DIAGRAMS_KEY, on ? "on" : "off");
  } catch {
    // Blocked storage: the choice just isn't remembered.
  }
}

interface Pages {
  index: number;
  count: number;
}

/**
 * How the chart is laid out: columns that turn a page sideways (the default),
 * or one tall column that scrolls down (CHD-5, once autoscroll has started).
 */
type Flow = "pages" | "scroll";

/** The distance of one page turn, gap included; 0 before layout (or in tests). */
function pitch(area: HTMLElement, flow: Flow): number {
  if (flow === "scroll") return area.clientHeight;
  const gap = parseFloat(getComputedStyle(area).columnGap) || 0;
  return area.clientWidth > 0 ? area.clientWidth + gap : 0;
}

function measure(area: HTMLElement, flow: Flow): Pages {
  const step = pitch(area, flow);
  if (step === 0) return { index: 0, count: 1 };
  if (flow === "scroll") {
    const count = Math.max(1, Math.ceil(area.scrollHeight / step - 0.01));
    const atEnd = area.scrollTop >= area.scrollHeight - area.clientHeight - 1;
    return {
      index: atEnd ? count - 1 : Math.floor(area.scrollTop / step + 0.01),
      count,
    };
  }
  const gap = step - area.clientWidth;
  return {
    index: Math.round(area.scrollLeft / step),
    count: Math.max(1, Math.round((area.scrollWidth + gap) / step)),
  };
}

/** The first line of the page in view, so autoscroll starts where the player is reading. */
function firstInView(area: HTMLElement): HTMLElement | undefined {
  if (area.scrollLeft === 0) return undefined;
  const left = area.getBoundingClientRect().left;
  const lines = area.querySelectorAll<HTMLElement>(
    ".chart__label, .chart__comment, .chart__line, .chart__blank",
  );
  return Array.from(lines).find(
    (line) => line.getBoundingClientRect().left >= left - 1,
  );
}

const reducedMotion = (): boolean =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A chord chart on the session screen (CHD-2): stand-size type in columns
 * (two on a wide window, one on a narrow one) that flow into pages. ↑ / ↓
 * press Previous / Next page, so the chart moves a page at a time inside its
 * own area and the page itself never scrolls. "−" / "+" zoom 75–150%.
 *
 * CHD-5: with autoscroll on, the chart becomes one tall column that glides
 * down at a speed set by the song's length, so its last line comes into view
 * as the song ends. Only the chart area moves. With reduced motion it turns a
 * page at a time instead. ↑ / ↓ still turn a page while it runs.
 */
export function SessionChart({
  source,
  label,
  controls,
  play,
  voicings,
  onVoicing,
  autoscroll,
  focus,
}: {
  source: string;
  label: string;
  /** CHD-3: the entry's key, the song's capo and tonality. */
  play?: { key?: string; capo?: number; tonality?: "major" | "minor" };
  /** Keys shown first on the chart's row (the Chart and Score toggles). */
  controls?: ReactNode;
  /** CHD-4: the song's chosen voicings, and saving a new choice. */
  voicings?: Readonly<Record<string, number>>;
  onVoicing?: (chord: string, voicing: number) => void;
  /** CHD-5: autoscroll, run by the session (A starts and stops it). */
  autoscroll?: {
    on: boolean;
    onToggle: () => void;
    /** How long the chart takes to scroll at 100%. */
    seconds: number;
    /** Percent, 50–200. */
    speed: number;
    onSpeed: (direction: 1 | -1) => void;
  };
  /** NOT-12: Focus's zoom, and the bar the controls move into. */
  focus?: SheetFocus;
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
  const {
    zoom,
    steps,
    change: onZoom,
  } = useSheetZoom(CHART_ZOOM_KEY, focus?.on);
  const [pages, setPages] = useState<Pages>({ index: 0, count: 1 });
  const scrolling = autoscroll?.on === true;
  const [flow, setFlow] = useState<Flow>("pages");
  const area = useRef<HTMLDivElement>(null);
  /** Where the reader was when autoscroll first started, to start from there. */
  const anchor = useRef<HTMLElement>(undefined);

  const update = useCallback(() => {
    if (area.current !== null) setPages(measure(area.current, flow));
  }, [flow]);

  /** NOT-12: the first line on the page being read, kept through a reflow. */
  const reading = useRef<HTMLElement>(undefined);

  useLayoutEffect(() => {
    const el = area.current;
    if (el === null) return;
    // A zoom or resize (opening Focus, say) reflows the columns: turn to the
    // page that now holds the line being read, or the first page.
    // A scrolling chart keeps its place.
    const reset = () => {
      if (flow === "pages") {
        el.scrollLeft = 0;
        const line = reading.current;
        const step = pitch(el, flow);
        if (line !== undefined && el.contains(line) && step > 0) {
          const offset =
            line.getBoundingClientRect().left - el.getBoundingClientRect().left;
          el.scrollLeft = Math.max(0, Math.floor(offset / step + 0.01)) * step;
        }
      }
      update();
    };
    reset();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(reset);
    observer.observe(el);
    return () => observer.disconnect();
  }, [zoom, source, update, diagrams, flow]);

  // CHD-5: the first start turns the columns into one tall column, from the page in view.
  useLayoutEffect(() => {
    const el = area.current;
    if (!scrolling || flow === "scroll" || el === null) return;
    anchor.current = firstInView(el);
    setFlow("scroll");
  }, [scrolling, flow]);

  useLayoutEffect(() => {
    const el = area.current;
    const line = anchor.current;
    if (flow !== "scroll" || el === null || line === undefined) return;
    anchor.current = undefined;
    el.scrollTop +=
      line.getBoundingClientRect().top - el.getBoundingClientRect().top;
    update();
  }, [flow, update]);

  const seconds = autoscroll?.seconds ?? 0;
  const speed = autoscroll?.speed;
  useEffect(() => {
    const el = area.current;
    if (!scrolling || flow !== "scroll" || el === null) return;
    const rate = () =>
      scrollSpeed({
        chartHeight: el.scrollHeight,
        viewHeight: el.clientHeight,
        durationSeconds: seconds,
        speed,
      });
    if (reducedMotion()) {
      // A page at a time, as often as gliding would cover a page.
      let timer: ReturnType<typeof setTimeout> | undefined;
      const wait = () => {
        const r = rate();
        if (r <= 0) return;
        timer = setTimeout(
          () => {
            el.scrollTop += el.clientHeight;
            update();
            wait();
          },
          (el.clientHeight / r) * 1000,
        );
      };
      wait();
      return () => clearTimeout(timer);
    }
    // Glide: keep the exact position, since scrollTop rounds to whole pixels.
    let at = el.scrollTop;
    let last: number | undefined;
    let frame = requestAnimationFrame(function glide(time: number) {
      // A page turned by hand (↑ / ↓) moves where the glide carries on from.
      if (Math.abs(el.scrollTop - at) > 2) at = el.scrollTop;
      if (last !== undefined) {
        at = Math.min(
          at + (rate() * (time - last)) / 1000,
          el.scrollHeight - el.clientHeight,
        );
        el.scrollTop = at;
      }
      last = time;
      frame = requestAnimationFrame(glide);
    });
    return () => {
      cancelAnimationFrame(frame);
      update();
    };
  }, [scrolling, flow, seconds, speed, update]);

  function turn(direction: 1 | -1) {
    const el = area.current;
    if (el === null) return;
    if (flow === "scroll") {
      el.scrollTop += direction * pitch(el, flow);
    } else {
      const { index, count } = measure(el, flow);
      const next = Math.max(0, Math.min(count - 1, index + direction));
      el.scrollLeft = next * pitch(el, flow);
      reading.current = firstInView(el);
    }
    update();
  }

  return (
    <div
      className="chart-session"
      style={{ "--chart-zoom": String(zoom / 100) } as CSSProperties}
    >
      <SheetControls focus={focus}>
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
        <ZoomControl zoom={zoom} onZoom={onZoom} steps={steps} />
        {autoscroll !== undefined && (
          <button
            type="button"
            className="key key--quiet chart__autoscroll"
            aria-pressed={scrolling}
            onClick={autoscroll.onToggle}
          >
            Autoscroll
          </button>
        )}
        {autoscroll !== undefined && scrolling && (
          <span className="chart__speed">
            <button
              type="button"
              className="key key--quiet"
              aria-label="Slower"
              disabled={autoscroll.speed <= SCROLL_SPEED.min}
              onClick={() => autoscroll.onSpeed(-1)}
            >
              ‹
            </button>
            <span className="chart__page">Speed {autoscroll.speed}%</span>
            <button
              type="button"
              className="key key--quiet"
              aria-label="Faster"
              disabled={autoscroll.speed >= SCROLL_SPEED.max}
              onClick={() => autoscroll.onSpeed(1)}
            >
              ›
            </button>
          </span>
        )}
        {!scrolling && pages.count > 1 && (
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
      </SheetControls>
      <div
        className={
          flow === "scroll"
            ? "chart__viewport chart__viewport--scroll"
            : "chart__viewport"
        }
        ref={area}
      >
        {/* The diagrams open the chart's first page and flow into pages with it, so none is cut off. */}
        {diagrams && (
          <ChordStrip
            chords={chords}
            voicings={voicings}
            onVoicing={onVoicing}
          />
        )}
        <ChartView source={source} label={label} play={play} />
      </div>
    </div>
  );
}
