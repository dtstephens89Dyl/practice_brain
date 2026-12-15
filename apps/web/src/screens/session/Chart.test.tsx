import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

// The score itself is not under test here: alphaTab never finishes loading.
vi.mock('../../notation/alphatab', () => ({ loadAlphaTab: () => new Promise(() => {}) }));

// Written for these tests; not from any published song.
const CHART = [
  '{title: Harbour}',
  '{soc}',
  '[G]Morning li[C]ght',
  '{eoc}',
  '{chorus}',
].join('\n');

async function open({ score = false } = {}) {
  const seeded = await seedSession(['Harbour song', 'A Dorian']);
  await seeded.services.repositories.items.update(seeded.itemIds[0] ?? '', {
    type: 'song',
    tonality: 'major',
    // Played in the key the chart is written in (G, its first chord).
    keys: ['G'],
    currentKey: 'G',
    chart: { source: CHART },
    ...(score ? { score: { kind: 'alphatex' as const, source: '5.3 7.3 8.3' } } : {}),
  });
  renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  await screen.findByRole('button', { name: 'Start item' });
  return seeded;
}

const chart = () => screen.queryByRole('region', { name: 'Chart for Harbour song' });
const score = () => document.querySelector('.session__score .score');

describe('Chord chart in a session (CHD-2)', () => {
  it('a song with a chart shows it in the score area', async () => {
    await open();
    const shown = chart();
    expect(shown).not.toBeNull();
    expect(shown?.closest('.session__score')).not.toBeNull();
    // The sheet's other lines close up, as with an open score.
    expect(document.querySelector('.session__sheet--score')).not.toBeNull();
    expect(within(shown as HTMLElement).getByText('Morning li')).toBeInTheDocument();
    // A repeated chorus shows its chords, not its words again.
    const again = within(shown as HTMLElement).getAllByText('Chorus');
    expect(again).toHaveLength(2);
    expect(within(shown as HTMLElement).getAllByText('G')).toHaveLength(2);
    expect(within(shown as HTMLElement).getAllByText('Morning li')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Chart' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('S and C switch between score and chart', async () => {
    const user = userEvent.setup();
    await open({ score: true });
    // The chart shows first.
    expect(chart()).not.toBeNull();
    expect(score()).toBeNull();

    await user.keyboard('s');
    expect(score()).not.toBeNull();
    expect(chart()).toBeNull();
    expect(screen.getByRole('button', { name: 'Score' })).toHaveAttribute('aria-pressed', 'true');

    await user.keyboard('c');
    expect(chart()).not.toBeNull();
    expect(score()).toBeNull();

    // C again closes the chart; the toggles stay on the sheet.
    await user.keyboard('c');
    expect(chart()).toBeNull();
    expect(score()).toBeNull();
    expect(screen.getByRole('button', { name: 'Chart' })).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByRole('button', { name: 'Chart' }));
    expect(chart()).not.toBeNull();
  });

  it('an item without a chart has no chart key', async () => {
    const user = userEvent.setup();
    await open();
    await user.keyboard('c');
    expect(chart()).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Start item' }));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await user.keyboard('{PageDown}');
    await user.keyboard(' ');
    await screen.findByRole('heading', { name: 'A Dorian' });
    // A Dorian has no chart and no score: no toggles, and C and S do nothing.
    expect(screen.queryByRole('button', { name: 'Chart' })).toBeNull();
    await user.keyboard('cs');
    expect(document.querySelector('.session__score')).toBeNull();
  });

  it('zoom keys change the chart size and are remembered', async () => {
    const user = userEvent.setup();
    localStorage.clear();
    await open();
    await user.keyboard('+');
    expect(screen.getByText('125%')).toBeInTheDocument();
    const area = document.querySelector<HTMLElement>('.chart-session');
    expect(area?.style.getPropertyValue('--chart-zoom')).toBe('1.25');
    expect(localStorage.getItem('practice-brain:chart-zoom')).toBe('125');
    await user.keyboard('--');
    expect(screen.getByText('75%')).toBeInTheDocument();
  });
});
