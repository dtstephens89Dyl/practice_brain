import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FOCUS_ZOOM_KEY, SCORE_ZOOM_KEY } from '../../notation/zoom';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

// The notation itself is not under test here: alphaTab never finishes loading.
vi.mock('../../notation/alphatab', () => ({ loadAlphaTab: () => new Promise(() => {}) }));

// Written for these tests.
const SCORE = { kind: 'alphatex' as const, source: '5.3 7.3 8.3' };

/** Opens a session; `scored` items get a typed score. */
async function open(items: { name: string; scored: boolean }[]) {
  const seeded = await seedSession(items.map((i) => i.name));
  for (const [i, it] of items.entries()) {
    if (it.scored)
      await seeded.services.repositories.items.update(seeded.itemIds[i] ?? '', { score: SCORE });
  }
  renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  await screen.findByRole('button', { name: 'Start item' });
  return seeded;
}

const press = (key: string) => fireEvent.keyDown(window, { key });
const inFocus = () => document.querySelector('.session--focus') !== null;
const phase = () => document.querySelector('.session')?.getAttribute('data-phase');
const bar = () => screen.getByRole('contentinfo', { name: 'Actions' });

/** Opens the score with S, then Focus with F. */
async function openFocus() {
  press('s');
  await screen.findByRole('button', { name: 'Focus' });
  press('f');
  await waitFor(() => expect(inFocus()).toBe(true));
}

const root = document.documentElement as HTMLElement & {
  requestFullscreen?: () => Promise<void>;
};

function setFullscreenElement(el: Element | null) {
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: el });
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  Reflect.deleteProperty(root, 'requestFullscreen');
  setFullscreenElement(null);
});

describe('Focus view (NOT-12)', () => {
  it('F opens focus and Esc closes it', async () => {
    await open([
      { name: 'Harbour etude', scored: true },
      { name: 'A Dorian', scored: false },
    ]);
    // No Focus key, and F does nothing, until a sheet is open.
    expect(screen.queryByRole('button', { name: 'Focus' })).toBeNull();
    press('f');
    expect(inFocus()).toBe(false);

    await openFocus();
    expect(within(bar()).getByRole('button', { name: 'Exit focus' })).toBeInTheDocument();
    expect(within(bar()).getByText('Harbour etude')).toBeInTheDocument();
    // The score's own row (zoom) has moved into the bar.
    expect(await within(bar()).findByRole('button', { name: 'Zoom in' })).toBeInTheDocument();
    // The timer and tempo are in the bar, not in a readouts zone.
    expect(within(bar()).getByRole('timer')).toBeInTheDocument();
    expect(document.querySelector('.session__readouts')).toBeNull();

    press('Escape');
    expect(inFocus()).toBe(false);
    expect(screen.queryByRole('button', { name: 'Exit focus' })).toBeNull();
    // Same item, the score still open, the four zones back.
    expect(screen.getByRole('heading', { name: 'Harbour etude' })).toBeInTheDocument();
    expect(document.querySelector('.session__score .score')).not.toBeNull();
    expect(document.querySelector('.session__readouts')).not.toBeNull();

    // F closes it too, and so does the Exit focus key.
    press('f');
    expect(inFocus()).toBe(true);
    press('f');
    expect(inFocus()).toBe(false);
    press('f');
    fireEvent.click(screen.getByRole('button', { name: 'Exit focus' }));
    expect(inFocus()).toBe(false);
  });

  it('focus falls back to a full-window overlay without the fullscreen api', async () => {
    await open([{ name: 'Harbour etude', scored: true }]);
    // jsdom has no Fullscreen API.
    expect(root.requestFullscreen).toBeUndefined();
    await openFocus();
    expect(document.fullscreenElement ?? null).toBeNull();
    expect(screen.getByRole('button', { name: 'Exit focus' })).toBeInTheDocument();
    press('Escape');
    expect(inFocus()).toBe(false);

    // A browser that refuses fullscreen gets the same overlay.
    root.requestFullscreen = vi.fn(() => Promise.reject(new Error('denied')));
    press('f');
    await act(async () => {});
    expect(root.requestFullscreen).toHaveBeenCalled();
    expect(inFocus()).toBe(true);
  });

  it('leaving browser fullscreen closes focus', async () => {
    await open([{ name: 'Harbour etude', scored: true }]);
    root.requestFullscreen = vi.fn(() => {
      setFullscreenElement(root);
      document.dispatchEvent(new Event('fullscreenchange'));
      return Promise.resolve();
    });
    await openFocus();
    // The whole app goes fullscreen, so the bar and keys stay inside it.
    expect(root.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(inFocus()).toBe(true);

    // The browser's own Esc (or a gesture) leaves fullscreen.
    act(() => {
      setFullscreenElement(null);
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    expect(inFocus()).toBe(false);
    expect(document.querySelector('.session__readouts')).not.toBeNull();
  });

  it('log keys and pedal keys work in focus', async () => {
    const { services, sessionId } = await open([
      { name: 'Harbour etude', scored: true },
      { name: 'Quay waltz', scored: true },
    ]);
    await openFocus();
    press('PageDown'); // Ready: start the item
    expect(phase()).toBe('playing');
    press('PageUp'); // Pause
    expect(phase()).toBe('paused');
    expect(within(bar()).getByText('paused')).toBeInTheDocument();
    press(' '); // Resume
    expect(phase()).toBe('playing');
    expect(inFocus()).toBe(true);

    // The four log keys sit in the bar, in order, Done the one primary key.
    const keys = ['Nailed it', 'Done', 'Struggled', 'Skip'].map((name) =>
      within(bar()).getByRole('button', { name }),
    );
    expect(keys.map((k) => k.textContent)).toEqual(['Nailed it', 'Done', 'Struggled', 'Skip']);
    expect(document.querySelectorAll('.session__actions .key--primary')).toHaveLength(1);
    expect(keys[1]).toHaveClass('key--primary');

    press('3');
    expect(phase()).toBe('logging');
    expect(within(bar()).getByRole('button', { name: 'Struggled' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // Logging shows the tempo nudge in the bar; → nudges it.
    expect(within(bar()).getByRole('button', { name: 'Clean +4' })).toBeInTheDocument();
    press('ArrowRight');
    expect(within(bar()).getByText('104')).toBeInTheDocument();

    press('PageDown'); // Logging: on to Up next
    press('PageDown'); // Up next: the next item
    expect(phase()).toBe('ready');
    expect(inFocus()).toBe(true);
    expect(within(bar()).getByText('Quay waltz')).toBeInTheDocument();

    await waitFor(async () => {
      const [entry] = await services.repositories.sessions.listEntries(sessionId);
      expect(entry?.outcome).toBe('struggled');
      expect(entry?.tempoEnd).toBe(104);
    });
  });

  it('focus stays open for a next item with a score and closes for one without', async () => {
    await open([
      { name: 'Harbour etude', scored: true },
      { name: 'Quay waltz', scored: true },
      { name: 'A Dorian', scored: false },
    ]);
    await openFocus();
    for (const name of ['Harbour etude', 'Quay waltz']) {
      expect(within(bar()).getByText(name)).toBeInTheDocument();
      press(' '); // start
      press('2'); // Done
      press('PageDown'); // Up next
      press(' '); // Next item
    }
    // The third item has no score or chart: the four zones come back.
    expect(phase()).toBe('ready');
    expect(inFocus()).toBe(false);
    expect(screen.getByRole('heading', { name: 'A Dorian' })).toBeInTheDocument();
    expect(document.querySelector('.session__readouts')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Exit focus' })).toBeNull();
  });

  it('focus zoom is remembered apart from the sheet zoom', async () => {
    await open([{ name: 'Harbour etude', scored: true }]);
    press('s');
    await screen.findByRole('button', { name: 'Focus' });
    expect(screen.getByText('100%')).toBeInTheDocument();

    press('f');
    // Focus zooms up to 200%.
    for (let i = 0; i < 6; i++) press('+');
    expect(within(bar()).getByText('200%')).toBeInTheDocument();
    expect(within(bar()).getByRole('button', { name: 'Zoom in' })).toBeDisabled();
    expect(localStorage.getItem(FOCUS_ZOOM_KEY)).toBe('200');
    expect(localStorage.getItem(SCORE_ZOOM_KEY)).toBeNull();

    // Back on the sheet: its own zoom, untouched.
    press('Escape');
    expect(screen.getByText('100%')).toBeInTheDocument();
    press('-');
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(localStorage.getItem(SCORE_ZOOM_KEY)).toBe('75');

    // Focus again: its own zoom comes back.
    press('f');
    expect(within(bar()).getByText('200%')).toBeInTheDocument();
    expect(localStorage.getItem(FOCUS_ZOOM_KEY)).toBe('200');
  });
});
