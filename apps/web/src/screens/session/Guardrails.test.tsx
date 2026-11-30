import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

async function open({ lengthMinutes = 15, warmUp = false } = {}) {
  const seeded = await seedSession(['A Dorian', 'Blues lick']);
  const { sessions } = seeded.services.repositories;
  await sessions.update(seeded.sessionId, { lengthMinutes: lengthMinutes as 15 | 45 });
  if (warmUp) {
    const [first] = await sessions.listEntries(seeded.sessionId);
    await sessions.updateEntry(first?.id ?? '', { warmUp: true });
  }
  renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  await screen.findByRole('button', { name: 'Start item' });
  return seeded;
}

describe('Guardrails (GEN-6)', () => {
  it('skip break moves to the next item', async () => {
    const user = userEvent.setup();
    await open({ lengthMinutes: 45 });
    await user.click(screen.getByRole('button', { name: 'Start item' }));
    await user.keyboard('{PageDown}');
    expect(await screen.findByRole('heading', { name: 'Break. Shake out your hands.' })).toBeVisible();
    expect(screen.getByRole('timer')).toHaveTextContent('2:00');
    await user.click(screen.getByRole('button', { name: 'Skip break' }));
    expect(await screen.findByRole('heading', { name: 'Blues lick' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Start item' })).toBeEnabled();
  });

  it('short sessions have no break', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('button', { name: 'Start item' }));
    await user.keyboard('{PageDown}');
    expect(await screen.findByRole('button', { name: 'Next item' })).toBeVisible();
    expect(screen.queryByText('Break. Shake out your hands.')).toBeNull();
  });

  it('a warm-up starts at 70 percent and keeps the stored tempo', async () => {
    const user = userEvent.setup();
    const { services, itemIds, sessionId } = await open({ warmUp: true });
    expect(screen.getByText('Warm-up · 70%')).toBeVisible();
    expect(document.querySelector('.tempo__now')).toHaveTextContent('70');
    await user.click(screen.getByRole('button', { name: 'Start item' }));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(async () => {
      const [entry] = await services.repositories.sessions.listEntries(sessionId);
      expect(entry?.tempoEnd).toBe(70);
      expect(entry?.warmUp).toBe(true);
    });
    expect((await services.repositories.items.get(itemIds[0] ?? ''))?.tempo).toBe(100);
  });

  it('the tension toggle marks the entry', async () => {
    const user = userEvent.setup();
    const { services, sessionId } = await open();
    await user.click(screen.getByRole('button', { name: 'Start item' }));
    await user.click(screen.getByRole('button', { name: 'Struggled' }));
    const toggle = screen.getByRole('button', { name: 'Tension' });
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await waitFor(async () => {
      const [entry] = await services.repositories.sessions.listEntries(sessionId);
      expect(entry?.tension).toBe(true);
    });
  });

  it('an item marked tense last time shows the reminder and no Nailed suggestion', async () => {
    const user = userEvent.setup();
    const seeded = await seedSession(['A Dorian', 'Blues lick']);
    const { sessions } = seeded.services.repositories;
    const old = await sessions.create({
      mode: 'practice',
      lengthMinutes: 15,
      seed: 2,
      status: 'completed',
      startedAt: '2026-11-29T09:00:00.000Z',
    });
    const [e] = await sessions.createEntries([
      { sessionId: old.id, itemId: seeded.itemIds[0] ?? '', position: 0, plannedSeconds: 300 },
    ]);
    await sessions.updateEntry(e?.id ?? '', { outcome: 'struggled', tension: true });
    renderWithServices(
      <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
      seeded.services,
    );
    expect(await screen.findByText('Last time: tension. Stay loose.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Start item' }));
    await user.click(screen.getByRole('button', { name: 'Nailed it' }));
    expect(screen.queryByText(/Try \d+ next time/)).toBeNull();
  });
});
