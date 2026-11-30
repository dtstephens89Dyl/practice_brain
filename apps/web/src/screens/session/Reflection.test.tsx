import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices, testServices } from '../../test/services';
import { Home } from '../Home';
import { SessionScreen } from './SessionScreen';

const press = (key: string) => fireEvent.keyDown(window, { key });

afterEach(() => {
  Reflect.deleteProperty(navigator, 'wakeLock');
});

/** Plays both items (Struggled, then Done) and opens the wrap-up. */
async function wrapUp() {
  const seeded = await seedSession(['A Dorian', 'Blues lick']);
  renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  await screen.findByRole('button', { name: 'Start item' });
  press(' ');
  press('3'); // Struggled
  press('PageDown');
  press('PageDown');
  press(' ');
  press('PageDown'); // Done, then on to the wrap-up
  return { ...seeded, better: await screen.findByLabelText('What got better?') };
}

describe('Two-line wrap-up (SES-10)', () => {
  it('both prompts can be skipped with enter', async () => {
    const user = userEvent.setup();
    const { services, sessionId, better } = await wrapUp();
    expect(better).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await screen.findByLabelText('Next time, work on…')).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByLabelText('Pin as the focus for')).toBeNull();
    expect((await services.repositories.sessions.get(sessionId))?.reflection).toBeUndefined();
  });

  it('next time answer can be pinned as an item focus', async () => {
    const user = userEvent.setup();
    const { services, sessionId, itemIds } = await wrapUp();
    await user.keyboard('Cleaner shifts{Enter}');
    await user.type(await screen.findByLabelText('Next time, work on…'), 'Slow the position shift{Enter}');
    await waitFor(async () => {
      expect((await services.repositories.sessions.get(sessionId))?.reflection).toEqual({
        better: 'Cleaner shifts',
        next: 'Slow the position shift',
      });
    });
    // Suggested: the last item logged Struggled.
    expect(screen.getByLabelText('Pin as the focus for')).toHaveValue(itemIds[0]);
    await user.click(screen.getByRole('button', { name: 'Pin' }));
    expect(await screen.findByText('Pinned as the focus for A Dorian.')).toBeInTheDocument();
    expect((await services.repositories.items.get(itemIds[0] ?? ''))?.focus).toBe(
      'Slow the position shift',
    );
  });

  it("home shows last time's answer", async () => {
    const services = testServices();
    await services.repositories.sessions.create({
      mode: 'practice',
      lengthMinutes: 15,
      seed: 1,
      status: 'completed',
      startedAt: '2026-11-29T09:00:00.000Z',
      reflection: { next: 'even sixteenths at 100' },
    });
    renderWithServices(<Home />, services);
    expect(await screen.findByText('Last time: work on even sixteenths at 100')).toBeInTheDocument();
  });
});
