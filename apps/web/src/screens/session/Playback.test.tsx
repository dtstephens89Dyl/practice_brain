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

const PLAYING = 1;
const created: FakeApi[] = [];
// alphaTab is mocked at the module boundary, player included.
class FakeApi {
  error = emitter<unknown>();
  renderFinished = emitter();
  scoreLoaded = emitter<{ tempo: number; tracks: { name: string }[] }>();
  playerReady = emitter();
  playerStateChanged = emitter<{ state: number }>();
  playbackSpeed = 1;
  destroy = vi.fn();
  load = vi.fn();
  // The test score is written at 120 bpm.
  tex = vi.fn(() => this.scoreLoaded.emit({ tempo: 120, tracks: [{ name: 'Guitar' }] }));
  play = vi.fn(() => this.playerStateChanged.emit({ state: PLAYING }));
  stop = vi.fn(() => this.playerStateChanged.emit({ state: 0 }));
  constructor(
    public element: HTMLElement,
    public settings: unknown,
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

async function openWithScore() {
  const seeded = await seedSession(['Test lick', 'Blues lick'], { now: () => new Date() });
  await seeded.services.repositories.items.update(seeded.itemIds[0] ?? '', {
    score: { kind: 'alphatex', source: '\\title "Test lick" \\tempo 120 5.3 7.3 8.3 5.2' },
  });
  renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  await screen.findByRole('button', { name: 'Start item' });
  fireEvent.click(screen.getByRole('button', { name: 'Score' }));
  await screen.findByRole('img', { name: 'Score for Test lick' });
  const api = created.at(-1) as FakeApi;
  const play = screen.getByRole('button', { name: 'Play' });
  await waitFor(() => expect(play).toBeEnabled());
  return { api, play };
}

describe('Playback', () => {
  it('play uses the current item tempo', async () => {
    const { api, play } = await openWithScore();
    expect(api.settings).toMatchObject({
      player: { playerMode: 'EnabledSynthesizer', enableCursor: true },
    });
    // Nothing plays until asked.
    expect(api.play).not.toHaveBeenCalled();

    // The item is at 100 bpm and the score is written at 120.
    await waitFor(() => expect(api.playbackSpeed).toBeCloseTo(100 / 120));
    fireEvent.click(play);
    expect(api.play).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Stop' })).toHaveAttribute('aria-pressed', 'true');

    // A nudge changes the speed while it plays.
    fireEvent.click(screen.getByRole('button', { name: 'Tempo up 4' }));
    expect(api.playbackSpeed).toBeCloseTo(104 / 120);
    expect(screen.getByText('104 bpm')).toBeInTheDocument();
  });

  it('logging an item stops playback', async () => {
    const { api, play } = await openWithScore();
    fireEvent.click(screen.getByRole('button', { name: 'Start item' }));
    act(() => play.click());
    expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Done/ }));
    expect(api.stop).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
  });
});
