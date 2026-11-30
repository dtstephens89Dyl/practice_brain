import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

afterEach(() => {
  vi.useRealTimers();
});

async function playFirstItem() {
  const seeded = await seedSession(['A Dorian', 'Blues lick'], { now: () => new Date() });
  renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  const start = await screen.findByRole('button', { name: 'Start item' });
  const startedAt = Date.now();
  vi.useFakeTimers({ now: startedAt }); // the real clock, which the seeded session used
  fireEvent.click(start);
  return { ...seeded, startedAt };
}

/** Lets the repository promises settle under fake timers. */
const flush = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });

describe('Log the outcome', () => {
  it('saves the outcome, time, key and tempo straight away and updates the item', async () => {
    const { services, sessionId, itemIds, startedAt } = await playFirstItem();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(90_000);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await flush();

    const [entry] = await services.repositories.sessions.listEntries(sessionId);
    expect(entry).toMatchObject({
      outcome: 'done',
      actualSeconds: 90,
      key: 'A',
      tempoStart: 100,
      tempoEnd: 100,
    });
    const item = await services.repositories.items.get(itemIds[0] ?? '');
    expect(item?.lastPlayedAt).toBe(new Date(startedAt + 90_000).toISOString());
  });

  it('skip does not count as playing', async () => {
    const { services, itemIds } = await playFirstItem();
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    await flush();
    expect((await services.repositories.items.get(itemIds[0] ?? ''))?.lastPlayedAt).toBeUndefined();
  });

  it('nailed it shows the next-tempo suggestion in pencil', async () => {
    await playFirstItem();
    fireEvent.click(screen.getByRole('button', { name: 'Nailed it' }));
    await flush();
    expect(screen.getByText('Clean at 100. Try 104 next time.')).toHaveClass('pencil-note');
  });

  it('logging auto-advances after 4 seconds', async () => {
    await playFirstItem();
    fireEvent.click(screen.getByRole('button', { name: 'Struggled' }));
    await flush();
    expect(document.querySelector('.session')).toHaveAttribute('data-phase', 'logging');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_900);
    });
    expect(document.querySelector('.session')).toHaveAttribute('data-phase', 'logging');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(document.querySelector('.session')).toHaveAttribute('data-phase', 'up-next');
    expect(screen.getByText('Blues lick')).toBeInTheDocument();
  });
});
