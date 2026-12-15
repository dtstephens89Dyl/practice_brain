import { SCORE_FILE_MESSAGES } from '@practice-brain/core';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SheetControls, type SheetFocus } from './SheetControls';
import { ZoomControl } from './ZoomControl';
import { openPdf, type OpenedPdf, type PdfDocument } from './pdf';
import { SCORE_ZOOM_KEY, useSheetZoom } from './zoom';

/** The score row's words for a PDF: it is pictures of music, so nothing plays. */
export const PDF_NO_PLAYBACK = 'PDF: no playback';

/** Sharper than 2× costs memory on long scores without looking any better on a stand. */
const MAX_PIXEL_RATIO = 2;

interface PdfViewProps {
  /** The PDF's bytes; not modified. */
  data: Uint8Array;
  label?: string;
  /** Extra keys for the controls row (the session's Score toggle). */
  controls?: ReactNode;
  /** NOT-12: Focus's zoom, and the bar the controls move into. */
  focus?: SheetFocus;
}

/**
 * NOT-10: draws every page of a PDF score, one under another, at the panel's
 * width (times the remembered zoom). The pages scroll inside the score's own
 * area (`.score__viewport`, like NOT-9), never the page.
 */
export function PdfView({ data, label = 'Score', controls, focus }: PdfViewProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const pagesHost = useRef<HTMLDivElement>(null);
  /** The open document, or why it couldn't be opened, for the bytes it came from. */
  const [opened, setOpened] = useState<{
    data: Uint8Array;
    doc?: PdfDocument;
    error?: string;
  }>();
  const [drawError, setDrawError] = useState<string | null>(null);
  const current = opened?.data === data ? opened : undefined;
  const doc = current?.doc;
  const error = current?.error ?? drawError;
  const { zoom, steps, change: changeZoom } = useSheetZoom(SCORE_ZOOM_KEY, focus?.on);
  /** The viewport's inner width in CSS pixels; pages are drawn to fit it. */
  const [width, setWidth] = useState(0);

  // Open the document whenever the bytes change.
  useEffect(() => {
    let live = true;
    let pdf: OpenedPdf | undefined;
    openPdf(data).then(
      (p) => {
        pdf = p;
        if (live) setOpened({ data, doc: p.doc });
        else void p.close();
      },
      () => {
        if (live) setOpened({ data, error: SCORE_FILE_MESSAGES.pdf });
      },
    );
    return () => {
      live = false;
      void pdf?.close();
    };
  }, [data]);

  // Follow the panel's width, so the pages always fit it.
  useEffect(() => {
    const el = viewport.current;
    if (el === null) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Draw every page at the fitted width. A new width, zoom or file redraws.
  useEffect(() => {
    const host = pagesHost.current;
    if (doc === undefined || host === null || width <= 0) return;
    let live = true;
    const tasks: { cancel: () => void }[] = [];
    const pageWidth = Math.floor((width * zoom) / 100);
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const draw = async () => {
      const canvases: HTMLCanvasElement[] = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const page = await doc.getPage(n);
        if (!live) return;
        const base = page.getViewport({ scale: 1 });
        const scale = pageWidth / base.width;
        const view = page.getViewport({ scale: scale * ratio });
        const canvas = document.createElement('canvas');
        canvas.className = 'score__page';
        canvas.width = Math.floor(view.width);
        canvas.height = Math.floor(view.height);
        canvas.style.width = `${pageWidth}px`;
        canvas.style.height = `${Math.floor(base.height * scale)}px`;
        canvas.setAttribute('aria-hidden', 'true');
        canvas.dataset.page = String(n);
        canvases.push(canvas);
        const task = page.render({ canvas, viewport: view });
        tasks.push(task);
        if (n === 1) host.replaceChildren(canvas);
        else host.append(canvas);
        await task.promise;
      }
      if (live) host.replaceChildren(...canvases);
    };
    draw().catch((e: unknown) => {
      // A cancelled render (new width or zoom) is not an error.
      if (live && !(e instanceof Error && e.name === 'RenderingCancelledException'))
        setDrawError(SCORE_FILE_MESSAGES.pdf);
    });
    return () => {
      live = false;
      for (const t of tasks) t.cancel();
    };
  }, [doc, width, zoom]);

  return (
    <div className="score score--pdf">
      <SheetControls focus={focus}>
        {controls}
        <span className="score__note">{PDF_NO_PLAYBACK}</span>
        <ZoomControl zoom={zoom} onZoom={changeZoom} steps={steps} />
      </SheetControls>
      <div
        ref={viewport}
        className="score__viewport score__viewport--pdf"
        data-testid="score-viewport"
      >
        {error !== null && (
          <p className="score__error" role="status">
            {error}
          </p>
        )}
        {error === null && doc === undefined && <p className="score__loading">Loading the PDF…</p>}
        <div
          ref={pagesHost}
          className={`score__pages${error !== null ? ' score__surface--hidden' : ''}`}
          role="img"
          aria-label={label}
          data-pages={doc?.numPages}
        />
      </div>
    </div>
  );
}
