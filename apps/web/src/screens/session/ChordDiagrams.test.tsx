import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

vi.mock('../../notation/alphatab', () => ({ loadAlphaTab: () => new Promise(() => {}) }));

// Written for these tests; not from any published song.
const CHART = '{key: G}\n[G]Morning [D/F#]light [G]again [Cmaj9]here\n{soc}\n[Em]Sing [C]slow\n{eoc}';

async function open(chart: { source: string; voicings?: Record<string, number> } = { source: CHART }) {
  localStorage.clear();
  const seeded = await seedSession(['Harbour song']);
  await seeded.services.repositories.items.update(seeded.itemIds[0] ?? '', {
    type: 'song',
    tonality: 'major',
    keys: ['G'],
    currentKey: 'G',
    chart,
  });
  renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  await screen.findByRole('button', { name: 'Start item' });
  return seeded;
}

const names = () =>
  [...document.querySelectorAll('.diagrams .diagram__name')].map((n) => n.textContent);

describe('Chord diagrams (CHD-4)', () => {
  it('the diagram strip lists each chord once in order', async () => {
    const user = userEvent.setup();
    await open();
    expect(names()).toEqual(['G', 'D/F♯', 'Cmaj9', 'Em', 'C']);
    const strip = screen.getByRole('list', { name: 'Chord diagrams' });
    expect(within(strip).getByText('F♯ in the bass')).toBeInTheDocument();
    // Cmaj9 isn't in the vendored shapes.
    expect(within(strip).getByText('No diagram')).toBeInTheDocument();
    expect(within(strip).getAllByRole('img').length).toBe(4);

    // D hides the strip, and it stays hidden on this device.
    await user.keyboard('d');
    expect(screen.queryByRole('list', { name: 'Chord diagrams' })).toBeNull();
    expect(localStorage.getItem('practice-brain:chart-diagrams')).toBe('off');
    await user.keyboard('d');
    expect(screen.getByRole('list', { name: 'Chord diagrams' })).toBeInTheDocument();
  });

  it('tapping a diagram cycles and remembers its voicing', async () => {
    const user = userEvent.setup();
    const { services, itemIds } = await open();
    const key = screen.getByRole('button', { name: 'G, voicing 1 of 2' });
    await user.click(key);
    expect(screen.getByRole('button', { name: 'G, voicing 2 of 2' })).toBeInTheDocument();
    await waitFor(async () =>
      expect((await services.repositories.items.get(itemIds[0] ?? ''))?.chart?.voicings).toEqual({
        G: 1,
      }),
    );
    // Round again to the first.
    await user.click(screen.getByRole('button', { name: 'G, voicing 2 of 2' }));
    expect(screen.getByRole('button', { name: 'G, voicing 1 of 2' })).toBeInTheDocument();
  });

  it('a saved voicing is shown when the song opens', async () => {
    await open({ source: CHART, voicings: { Em: 1 } });
    expect(screen.getByRole('button', { name: 'Em, voicing 2 of 2' })).toBeInTheDocument();
  });
});
