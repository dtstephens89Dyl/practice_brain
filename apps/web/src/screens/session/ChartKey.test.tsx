import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

vi.mock('../../notation/alphatab', () => ({ loadAlphaTab: () => new Promise(() => {}) }));

// Written for these tests; not from any published song.
const CHART = '{key: G}\n[G]Morning [D/F#]light [Em]here';

const chordsShown = () =>
  within(screen.getByRole('region', { name: 'Chart for Harbour song' }))
    .getAllByText((_, el) => el?.classList.contains('chart__chord') === true)
    .map((el) => el.textContent);

describe('Chart in the key played (CHD-3)', () => {
  it('a rotating song shows its chart in the next key', async () => {
    const user = userEvent.setup();
    const seeded = await seedSession(['Harbour song', 'A Dorian']);
    const { items, sessions } = seeded.services.repositories;
    const id = seeded.itemIds[0] ?? '';
    await items.update(id, {
      type: 'song',
      tonality: 'major',
      keys: ['G', 'A'],
      currentKey: 'G',
      rotateKeys: true,
      chart: { source: CHART },
    });
    const first = renderWithServices(
      <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
      seeded.services,
    );
    await screen.findByRole('button', { name: 'Start item' });
    expect(chordsShown()).toEqual(['G', 'D/F♯', 'Em']);

    // Logging moves the song on to A.
    await user.click(screen.getByRole('button', { name: 'Start item' }));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(async () => expect((await items.get(id))?.currentKey).toBe('A'));
    first.unmount();

    // The next session plays it in A, with no extra rule.
    const next = await sessions.create({
      mode: 'practice',
      lengthMinutes: 15,
      seed: 2,
      status: 'in-progress',
      startedAt: new Date().toISOString(),
    });
    await sessions.createEntries([
      { sessionId: next.id, itemId: id, position: 0, plannedSeconds: 300 },
    ]);
    renderWithServices(<SessionScreen sessionId={next.id} onExit={() => {}} />, seeded.services);
    await screen.findByRole('button', { name: 'Start item' });
    expect(chordsShown()).toEqual(['A', 'E/G♯', 'F♯m']);
  });

  it('a capo shows the shapes and the keys they make', async () => {
    const seeded = await seedSession(['Harbour song']);
    await seeded.services.repositories.items.update(seeded.itemIds[0] ?? '', {
      type: 'song',
      tonality: 'major',
      keys: ['A'],
      currentKey: 'A',
      chart: { source: CHART, capo: 2 },
    });
    renderWithServices(
      <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
      seeded.services,
    );
    await screen.findByRole('button', { name: 'Start item' });
    expect(chordsShown()).toEqual(['G', 'D/F♯', 'Em']);
    expect(screen.getByText('Capo 2 · shapes in G, sounds in A')).toBeVisible();
  });
});
