import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { seedSession } from '../../test/session';
import { TEST_NOW, renderWithServices, testServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';
import { WrapUp } from './WrapUp';

const press = (key: string) => fireEvent.keyDown(window, { key });
const phase = () => document.querySelector('.session')?.getAttribute('data-phase');

afterEach(() => {
  Reflect.deleteProperty(navigator, 'wakeLock');
});

describe('Wrap-up', () => {
  it('mark known from wrap-up switches the item status', async () => {
    const user = userEvent.setup();
    const seeded = await seedSession(['Warm-up', 'Spider']);
    const { sessions, items } = seeded.services.repositories;
    const spiderId = seeded.itemIds[1] ?? '';
    // Two earlier sessions already Nailed at the 120 goal.
    for (const seed of [7, 8]) {
      const earlier = await sessions.create({
        mode: 'practice',
        lengthMinutes: 15,
        seed,
        status: 'completed',
        startedAt: new Date().toISOString(),
      });
      const [e] = await sessions.createEntries([
        { sessionId: earlier.id, itemId: spiderId, position: 0, plannedSeconds: 300 },
      ]);
      if (e !== undefined) await sessions.updateEntry(e.id, { outcome: 'nailed', tempoEnd: 120 });
    }
    renderWithServices(
      <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
      seeded.services,
    );
    await screen.findByRole('button', { name: 'Start item' });

    press(' '); // Warm-up: start, Done, on
    press('PageDown');
    press('PageDown');
    press(' '); // Spider: start, up to 120, Nailed it
    for (let i = 0; i < 5; i += 1) press('ArrowRight');
    press('1');
    press('PageDown');
    expect(phase()).toBe('wrap-up');

    expect(await screen.findByText('Spider 100 → 120 ▲20')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mark Known' }));
    await waitFor(async () => {
      const spider = await items.get(spiderId);
      expect(spider?.status).toBe('known');
      expect(spider?.statusChangedAt).toBeDefined();
    });
    expect(screen.queryByRole('button', { name: 'Mark Known' })).not.toBeInTheDocument();
  });

  it('requests a wake lock when playing and releases it at wrap-up', async () => {
    const release = vi.fn(() => Promise.resolve());
    const request = vi.fn(() => Promise.resolve({ release }));
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });
    const seeded = await seedSession(['Only item']);
    renderWithServices(
      <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
      seeded.services,
    );
    await screen.findByRole('button', { name: 'Start item' });
    press(' ');
    expect(phase()).toBe('playing');
    await waitFor(() => expect(request).toHaveBeenCalledWith('screen'));
    expect(release).not.toHaveBeenCalled();

    press('2');
    press('PageDown');
    expect(phase()).toBe('wrap-up');
    await waitFor(() => expect(release).toHaveBeenCalled());
  });

  it('ending early keeps unplayed entries and sums only what was played', async () => {
    const user = userEvent.setup();
    const onExit = vi.fn();
    const seeded = await seedSession(['A Dorian', 'Blues lick', 'Spider']);
    renderWithServices(
      <SessionScreen sessionId={seeded.sessionId} onExit={onExit} />,
      seeded.services,
    );
    await screen.findByRole('button', { name: 'Start item' });
    press(' ');
    press('ArrowRight');
    press('2');
    await user.click(screen.getByRole('button', { name: 'End session' }));
    await user.click(screen.getByRole('alertdialog').querySelector('.key--primary') as HTMLElement);
    expect(phase()).toBe('wrap-up');
    expect(await screen.findByText('A Dorian 100 → 104 ▲4')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save and finish' }));
    await waitFor(() => expect(onExit).toHaveBeenCalled());
    const { sessions } = seeded.services.repositories;
    const session = await sessions.get(seeded.sessionId);
    expect(session?.status).toBe('completed');
    expect(session?.endedAt).toBeDefined();
    const entries = await sessions.listEntries(seeded.sessionId);
    expect(entries.map((e) => e.outcome)).toEqual(['done', undefined, undefined]);
  });

  it('wrap-up shows the milestone line', async () => {
    const services = testServices();
    const { sessions } = services.repositories;
    const log = async (seconds: number) => {
      const session = await sessions.create({
        mode: 'practice',
        lengthMinutes: 60,
        seed: 1,
        status: 'completed',
        startedAt: TEST_NOW.toISOString(),
      });
      const [e] = await sessions.createEntries([
        { sessionId: session.id, itemId: 'dorian', position: 0, plannedSeconds: 300 },
      ]);
      if (e !== undefined)
        await sessions.updateEntry(e.id, { outcome: 'done', actualSeconds: seconds });
      return session;
    };
    await log(10 * 3600 - 120); // 9 h 58 min before
    const crossing = await log(300);
    const later = await log(300);
    const saved = () => Promise.resolve();
    const { unmount } = renderWithServices(<WrapUp session={crossing} saved={saved} />, services);
    expect(await screen.findByText('10 hours practised.')).toHaveClass('pencil-note');
    unmount();
    // The next session has nothing to say about it.
    renderWithServices(<WrapUp session={later} saved={saved} />, services);
    await screen.findByText('Session done');
    expect(screen.queryByText(/hours practised/)).not.toBeInTheDocument();
  });
});
