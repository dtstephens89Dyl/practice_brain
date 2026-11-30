import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

const texts: string[] = [];
// alphaTab is mocked at the module boundary; the test reads the alphaTex it is given.
class FakeApi {
  private handlers = () => ({ on: () => {} });
  error = this.handlers();
  renderFinished = this.handlers();
  scoreLoaded = this.handlers();
  playerReady = this.handlers();
  playerStateChanged = this.handlers();
  playbackSpeed = 1;
  destroy = vi.fn();
  load = vi.fn();
  tex = vi.fn((tex: string) => texts.push(tex));
  play = vi.fn();
  stop = vi.fn();
}
vi.mock('../../notation/alphatab', () => ({
  loadAlphaTab: () =>
    Promise.resolve({
      AlphaTabApi: FakeApi,
      StaveProfile: { ScoreTab: 1 },
      synth: { PlayerState: { Playing: 1 } },
    }),
}));

describe('Rotate keys (GEN-7)', () => {
  it("a generated scale is drawn in the entry's key", async () => {
    const user = userEvent.setup();
    const seeded = await seedSession(['C major', 'Blues lick']);
    const { items, sessions } = seeded.services.repositories;
    const id = seeded.itemIds[0] ?? '';
    // The score was saved in C; the item has since moved on to D.
    await items.update(id, {
      keys: ['C', 'D', 'E'],
      currentKey: 'D',
      score: { kind: 'generated-scale', scale: 'major', key: 'C', position: 1 },
    });
    renderWithServices(
      <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
      seeded.services,
    );
    await screen.findByRole('button', { name: 'Start item' });
    expect(screen.getByText('Key D')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Score' }));
    await waitFor(() => expect(texts.at(-1)).toContain('\\title "D major"'));

    // Logging moves the item to E, but this entry stays in D.
    await user.click(screen.getByRole('button', { name: 'Start item' }));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(async () => expect((await items.get(id))?.currentKey).toBe('E'));
    expect((await sessions.listEntries(seeded.sessionId))[0]?.key).toBe('D');
    expect(screen.getByText('Key D')).toBeVisible();
  });
});
