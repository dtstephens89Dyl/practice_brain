import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

/**
 * The one place the app loads pdf.js (NOT-10). It is a dynamic import, so the
 * library only downloads when a PDF is first shown, and tests mock this module
 * instead of pdf.js itself. The worker and the standard fonts are precached by
 * the service worker, so PDFs open offline.
 */
export async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  return pdfjs;
}

export type PdfJsModule = Awaited<ReturnType<typeof loadPdfJs>>;
export type PdfDocument = Awaited<ReturnType<PdfJsModule['getDocument']>['promise']>;

export interface OpenedPdf {
  doc: PdfDocument;
  /** Frees the document and its worker. */
  close: () => Promise<void>;
}

/**
 * Opens a PDF's bytes. pdf.js hands its input to a worker, which detaches the
 * buffer, so it gets a copy and the caller's bytes stay usable. Owner-password
 * copy protection (print allowed, copy not) doesn't stop it drawing the pages:
 * pdf.js ignores permission flags. Rejects when the bytes aren't a readable PDF.
 */
export async function openPdf(data: Uint8Array): Promise<OpenedPdf> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({
    data: data.slice(),
    standardFontDataUrl: `${import.meta.env.BASE_URL}pdfjs/standard_fonts/`,
  });
  try {
    const doc = await task.promise;
    return { doc, close: () => task.destroy() };
  } catch (e) {
    void task.destroy();
    throw e;
  }
}

/** Whether the bytes open as a PDF with at least one page. */
export async function canOpenPdf(data: Uint8Array): Promise<boolean> {
  try {
    const { doc, close } = await openPdf(data);
    const ok = doc.numPages > 0;
    await close();
    return ok;
  } catch {
    return false;
  }
}
