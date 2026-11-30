import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TEST_NOW, renderWithServices, testServices } from '../test/services';
import { Home } from './Home';

/** An in-progress session with `logged` of `count` entries logged. */
async function openSession(count: number, logged: number, startedAt = TEST_NOW) {
  const services = testServices();
  const { sessions } = services.repositories;
  const session = await sessions.create({
    mode: 'practice',
    lengthMinutes: 30,
    seed: 1,
    status: 'in-progress',
    startedAt: new Date(startedAt.getTime() - 20 * 60 * 1000).toISOString(),
  });
  const entries = await sessions.createEntries(
    Array.from({ length: count }, (_, position) => ({
      sessionId: session.id,
      itemId: crypto.randomUUID(),
      position,
      plannedSeconds: 300,
    })),
  );
  for (const entry of entries.slice(0, logged)) {
    await sessions.updateEntry(entry.id, { outcome: 'done' });
  }
  return { services, sessionId: session.id };
}

describe('Home', () => {
  it('Home renders the app title', () => {
    renderWithServices(<Home />);
    expect(screen.getByRole('heading', { level: 1, name: 'Practice Brain' })).toBeInTheDocument();
  });

  it('offers to pick up an interrupted session', async () => {
    const user = userEvent.setup();
    const { services, sessionId } = await openSession(7, 3);
    const onResume = vi.fn();
    renderWithServices(<Home onResume={onResume} />, services);
    expect(
      await screen.findByRole('heading', { name: 'Pick up at item 4 of 7?' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Resume' }));
    expect(onResume).toHaveBeenCalledWith(sessionId);
  });

  it('end session completes a played session and opens its wrap-up', async () => {
    const user = userEvent.setup();
    const { services, sessionId } = await openSession(4, 1);
    const onWrapUp = vi.fn();
    renderWithServices(<Home onWrapUp={onWrapUp} />, services);
    await user.click(await screen.findByRole('button', { name: 'End session' }));
    await waitFor(() => expect(onWrapUp).toHaveBeenCalledWith(sessionId));
    const session = await services.repositories.sessions.get(sessionId);
    expect(session?.status).toBe('completed');
    expect(session?.endedAt).toBe(TEST_NOW.toISOString());
    expect(screen.queryByRole('button', { name: 'Resume' })).not.toBeInTheDocument();
  });

  it('end session abandons an unplayed session and stays home', async () => {
    const user = userEvent.setup();
    const { services, sessionId } = await openSession(4, 0);
    const onWrapUp = vi.fn();
    renderWithServices(<Home onWrapUp={onWrapUp} />, services);
    await user.click(await screen.findByRole('button', { name: 'End session' }));
    await waitFor(() => expect(screen.queryByText(/Pick up/)).not.toBeInTheDocument());
    expect((await services.repositories.sessions.get(sessionId))?.status).toBe('abandoned');
    expect(onWrapUp).not.toHaveBeenCalled();
  });
});
