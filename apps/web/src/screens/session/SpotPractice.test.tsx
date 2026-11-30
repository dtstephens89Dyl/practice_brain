import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

/** A tiny stand-in for alphaTab's event emitters. */
function emitter<T = void>() {
  const handlers: ((arg: T) => void)[] = [];
  return {
    on: (h: (arg: T) => void) => handlers.push(h),
    emit: (arg: T) => handlers.forEach((h) => h(arg)),
  };
}

/** Twelve 4/4 bars of 3840 ticks each. */
const BAR_TICKS = 3840;
const masterBars = Array.from({ length: 12 }, (_, i) => ({
  start: i * BAR_TICKS,
  calculateDuration: () => BAR_TICKS,
}));

const PLAYING = 1;
const created: FakeApi[] = [];
// alphaTab is mocked at the module boundary, player included.
class FakeApi {
  error = emitter<unknown>();
  renderFinished = emitter();
  scoreLoaded = emitter<{ tempo: number; tracks: { name: string }[]; masterBars: unknown[] }>();
  playerReady = emitter();
  playerStateChanged = emitter<{ state: number }>();
  playbackSpeed = 1;
  playbackRange: { startTick: number; endTick: number } | null = null;
  isLooping = false;
  destroy = vi.fn();
  load = vi.fn();
  tex = vi.fn(() =>
    this.scoreLoaded.emit({ tempo: 120, tracks: [{ name: 'Guitar' }], masterBars }),
  );
  play = vi.fn(() => this.playerStateChanged.emit({ state: PLAYING }));
  stop = vi.fn(() => this.playerStateChanged.emit({ state: 0 }));
  constructor(
    public element: HTMLElement,
    public settings: { display: Record<string, unknown> },
  ) {
    created.push(this);
    queueMicrotask(() => this.playerReady.emit());
  }
}
vi.mock('../../notation/alphatab', () => ({
  loadAlphaTab: () =>
    Promise.resolve({
      AlphaTabApi: FakeApi,
      StaveProfile: { ScoreTab: 1 },
      synth: { PlayerState: { Playing: PLAYING } },
    }),
}));

const TUNE = Array.from({ length: 12 }, (_, i) => `${i % 5}.6.1`).join(' | ');

async function openSpot() {
  const seeded = await seedSession(['Night tune · bars 9–12', 'Blues lick'], {
    now: () => new Date(),
  });
  await seeded.services.repositories.items.update(seeded.itemIds[0] ?? '', {
    score: { kind: 'alphatex', source: TUNE },
    parentId: 'night-tune',
    bars: { start: 9, end: 12 },
  });
  renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  await screen.findByRole('button', { name: 'Start item' });
  fireEvent.click(screen.getByRole('button', { name: 'Score' }));
  await screen.findByRole('img', { name: 'Score for Night tune · bars 9–12' });
  await waitFor(() => expect(created.length).toBeGreaterThan(0));
  return created.at(-1) as FakeApi;
}

describe('Practise a spot', () => {
  it('a spot shows only its bars', async () => {
    const api = await openSpot();
    expect(api.settings.display).toMatchObject({ startBar: 9, barCount: 4 });
  });

  it("play loops the spot's bars", async () => {
    const api = await openSpot();
    await waitFor(() => expect(api.tex).toHaveBeenCalled());
    expect(api.playbackRange).toEqual({ startTick: 8 * BAR_TICKS, endTick: 12 * BAR_TICKS });
    expect(api.isLooping).toBe(true);
    // At the spot's tempo (100 bpm, written at 120). The speed follows the
    // loaded score's tempo in a later effect, so wait for it.
    await waitFor(() => expect(api.playbackSpeed).toBeCloseTo(100 / 120));

    const play = screen.getByRole('button', { name: 'Play' });
    await waitFor(() => expect(play).toBeEnabled());
    fireEvent.click(play);
    expect(api.play).toHaveBeenCalledTimes(1);
    // Logging stops the loop.
    fireEvent.click(screen.getByRole('button', { name: 'Start item' }));
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    });
    expect(api.stop).toHaveBeenCalled();
  });
});
