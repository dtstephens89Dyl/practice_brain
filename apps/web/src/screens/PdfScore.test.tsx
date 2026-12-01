import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithServices } from '../test/services';
import { seedSession } from '../test/session';
import { Library } from './Library';
import { SessionScreen } from './session/SessionScreen';

// pdf.js is mocked at the module boundary: the app only loads it through notation/pdf.
// A "PDF" here is any bytes starting with %PDF; anything else can't be opened.
const PAGES = 3;
const rendered: { width: number }[] = [];
function fakeDoc() {
  return {
    numPages: PAGES,
    getPage: () =>
      Promise.resolve({
        getViewport: ({ scale }: { scale: number }) => ({
          width: 600 * scale,
          height: 800 * scale,
        }),
        render: ({ viewport }: { viewport: { width: number } }) => {
          rendered.push({ width: viewport.width });
          return { promise: Promise.resolve(), cancel: () => {} };
        },
      }),
  };
}
const isPdf = (data: Uint8Array) => String.fromCharCode(...Array.from(data).slice(0, 4)) === '%PDF';
vi.mock('../notation/pdf', () => ({
  openPdf: (data: Uint8Array) =>
    isPdf(data)
      ? Promise.resolve({ doc: fakeDoc(), close: () => Promise.resolve() })
      : Promise.reject(new Error('Invalid PDF structure')),
  canOpenPdf: (data: Uint8Array) => Promise.resolve(isPdf(data)),
}));
// alphaTab must never be asked to read a PDF.
const alphaTabLoads = vi.fn();
vi.mock('../notation/alphatab', () => ({
  loadAlphaTab: () => {
    alphaTabLoads();
    return new Promise(() => {});
  },
}));

// jsdom has no layout: give the score area a width to fit pages to.
const clientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get: () => 800,
  });
});
afterAll(() => {
  if (clientWidth !== undefined)
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', clientWidth);
});
beforeEach(() => {
  rendered.length = 0;
  alphaTabLoads.mockClear();
  localStorage.clear();
});

// Built in this realm (TextEncoder's arrays fail jsdom's instanceof checks).
const PDF_BYTES = Uint8Array.from('%PDF-1.7 test score written for these tests', (c) =>
  c.charCodeAt(0),
);

async function sessionWithPdf(fromMemory = false) {
  const seeded = await seedSession(['Etude', 'A Dorian']);
  const { items, scoreFiles } = seeded.services.repositories;
  const itemId = seeded.itemIds[0] ?? '';
  const file = await scoreFiles.create({
    itemId,
    fileName: 'etude.pdf',
    format: 'pdf',
    data: PDF_BYTES,
  });
  await items.update(itemId, {
    score: { kind: 'pdf', fileId: file.id, fileName: 'etude.pdf' },
    ...(fromMemory ? { fromMemory: true } : {}),
  });
  renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  await screen.findByRole('button', { name: 'Start item' });
  return seeded;
}

/** The drawn pages inside the session's score area. */
const pages = () => document.querySelectorAll('.session__score canvas.score__page');

describe('PDF scores (NOT-10)', () => {
  it('attaching a pdf stores it and links it as a pdf score', async () => {
    const user = userEvent.setup();
    const { services } = renderWithServices(<Library />);
    await user.click(await screen.findByRole('button', { name: 'Add item' }));
    await user.type(screen.getByLabelText('Name'), 'Etude');
    await user.click(screen.getByRole('tab', { name: 'Score' }));

    // A file that isn't a readable PDF is refused and nothing is kept.
    await user.upload(
      screen.getByLabelText('Attach a file'),
      new File(['not a pdf'], 'broken.pdf', { type: 'application/pdf' }),
    );
    expect(await screen.findByText("That PDF couldn't be opened")).toBeInTheDocument();
    expect(screen.queryByText('broken.pdf')).toBeNull();

    await user.upload(
      screen.getByLabelText('Attach a file'),
      new File([PDF_BYTES], 'etude.pdf', { type: 'application/pdf' }),
    );
    expect(await screen.findByText('etude.pdf')).toBeInTheDocument();
    expect(screen.queryByText("That PDF couldn't be opened")).toBeNull();
    // The preview shows every page, fitted to the area's width.
    expect(await screen.findByRole('img', { name: 'Score preview' })).toBeInTheDocument();
    await waitFor(() =>
      expect(document.querySelectorAll('canvas.score__page')).toHaveLength(PAGES),
    );
    const first = document.querySelector<HTMLCanvasElement>('canvas.score__page');
    expect(first?.style.width).toBe('800px');
    expect(screen.getByText('PDF: no playback')).toBeInTheDocument();
    expect(screen.queryByLabelText('Track')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByRole('list', { name: 'Library items' });
    const [item] = await services.repositories.items.list();
    expect(item?.score).toEqual({
      kind: 'pdf',
      fileId: expect.any(String),
      fileName: 'etude.pdf',
    });
    const fileId = item?.score?.kind === 'pdf' ? item.score.fileId : '';
    const stored = await services.repositories.scoreFiles.get(fileId);
    expect(stored).toMatchObject({
      itemId: item?.id,
      fileName: 'etude.pdf',
      format: 'pdf',
    });
    expect(Array.from(stored?.data ?? [])).toEqual(Array.from(PDF_BYTES));
    expect(alphaTabLoads).not.toHaveBeenCalled();
  });

  it('a pdf score shows no playback controls', async () => {
    const user = userEvent.setup();
    await sessionWithPdf();
    await user.click(screen.getByRole('button', { name: 'Score' }));

    expect(await screen.findByText('PDF: no playback')).toBeVisible();
    await waitFor(() => expect(pages()).toHaveLength(PAGES));
    expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
    expect(screen.getByRole('img', { name: 'Score for Etude' })).toBeInTheDocument();
    expect(alphaTabLoads).not.toHaveBeenCalled();

    // "+" and "−" on the keyboard zoom the pages, and the zoom is remembered.
    await user.keyboard('+');
    expect(screen.getByText('125%')).toBeInTheDocument();
    await waitFor(() =>
      expect(document.querySelector<HTMLElement>('.score__page')?.style.width).toBe('1000px'),
    );
    await user.keyboard('-');
    await user.keyboard('-');
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(localStorage.getItem('practice-brain:score-zoom')).toBe('75');

    // Tempo nudges still work on a PDF item.
    await user.click(screen.getByRole('button', { name: 'Start item' }));
    await user.keyboard('{ArrowRight}');
    expect(document.querySelector('.tempo__now')?.textContent).toBe('104');
  });

  it('from memory hides a pdf score until peek', async () => {
    const user = userEvent.setup();
    const { services, sessionId } = await sessionWithPdf(true);
    expect(screen.getByText('From memory')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Score' })).toBeNull();
    expect(document.querySelector('.session__score')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Start item' }));
    await user.keyboard('p');
    await waitFor(() => expect(pages()).toHaveLength(PAGES));
    expect(screen.queryByText('From memory')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(async () => {
      const [first] = await services.repositories.sessions.listEntries(sessionId);
      expect(first?.peeked).toBe(true);
    });
  });
});
