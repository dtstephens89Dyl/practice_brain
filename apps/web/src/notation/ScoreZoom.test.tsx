import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ScoreView } from './ScoreView';
import { SCORE_ZOOM_KEY } from './zoom';

const created: FakeApi[] = [];
const noop = () => ({ on: () => {} });
// alphaTab is mocked at the module boundary.
class FakeApi {
  error = noop();
  renderFinished = noop();
  scoreLoaded = noop();
  playerReady = noop();
  playerStateChanged = noop();
  playbackSpeed = 1;
  destroy = vi.fn();
  load = vi.fn();
  tex = vi.fn();
  play = vi.fn();
  stop = vi.fn();
  updateSettings = vi.fn();
  render = vi.fn();
  constructor(
    public element: HTMLElement,
    public settings: {
      display: { scale: number };
      player: { scrollMode?: string; scrollElement?: HTMLElement };
    },
  ) {
    created.push(this);
  }
}
vi.mock('./alphatab', () => ({
  loadAlphaTab: () =>
    Promise.resolve({
      AlphaTabApi: FakeApi,
      StaveProfile: { ScoreTab: 1 },
      synth: { PlayerState: { Playing: 1 } },
    }),
}));

const SOURCE = { kind: 'tex', tex: '5.3 7.3 8.3' } as const;

beforeEach(() => {
  created.length = 0;
  localStorage.clear();
});

describe('Score view: the whole score (NOT-9)', () => {
  it('zoom keys change the score scale and are remembered', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<ScoreView source={SOURCE} />);
    await waitFor(() => expect(created).toHaveLength(1));
    const api = created[0] as FakeApi;
    expect(api.settings.display.scale).toBe(1);
    expect(screen.getByText('100%')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByText('125%')).toBeInTheDocument();
    expect(api.settings.display.scale).toBe(1.25);
    expect(api.updateSettings).toHaveBeenCalled();
    expect(api.render).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByRole('button', { name: 'Zoom in' })).toBeDisabled();
    expect(localStorage.getItem(SCORE_ZOOM_KEY)).toBe('150');

    // A new score view opens at the remembered zoom.
    unmount();
    render(<ScoreView source={SOURCE} />);
    await waitFor(() => expect(created).toHaveLength(2));
    expect((created[1] as FakeApi).settings.display.scale).toBe(1.5);
    expect(screen.getByText('150%')).toBeInTheDocument();
  });

  it('playback scrolls the score panel, not the page', async () => {
    render(<ScoreView source={SOURCE} playback={{ tempo: 100 }} />);
    await waitFor(() => expect(created).toHaveLength(1));
    const { player } = (created[0] as FakeApi).settings;
    expect(player.scrollMode).toBe('Continuous');
    expect(player.scrollElement).toBe(screen.getByTestId('score-viewport'));
    expect(screen.getByTestId('score-viewport')).toContainElement(screen.getByRole('img'));
  });
});
