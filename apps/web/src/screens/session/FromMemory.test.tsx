import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

// The score itself is not under test here: alphaTab never finishes loading.
vi.mock('../../notation/alphatab', () => ({ loadAlphaTab: () => new Promise(() => {}) }));

async function open(fromMemory = true) {
  const seeded = await seedSession(['Blues lick', 'A Dorian']);
  await seeded.services.repositories.items.update(seeded.itemIds[0] ?? '', {
    score: { kind: 'alphatex', source: '5.3 7.3 8.3' },
    fromMemory,
  });
  renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  await screen.findByRole('button', { name: 'Start item' });
  return seeded;
}

describe('From memory (SES-11)', () => {
  it('from memory hides the score until peek', async () => {
    const user = userEvent.setup();
    await open();
    expect(screen.getByText('From memory')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Score' })).toBeNull();
    expect(document.querySelector('.session__score')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Peek' }));
    expect(document.querySelector('.session__score')).not.toBeNull();
    expect(screen.queryByText('From memory')).toBeNull();
  });

  it('peeking is saved on the entry', async () => {
    const user = userEvent.setup();
    const { services, sessionId } = await open();
    await user.click(screen.getByRole('button', { name: 'Start item' }));
    await user.keyboard('p');
    expect(document.querySelector('.session__score')).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(async () => {
      const [first, second] = await services.repositories.sessions.listEntries(sessionId);
      expect(first?.peeked).toBe(true);
      expect(first?.outcome).toBe('done');
      expect(second?.peeked).toBeUndefined();
    });
  });

  it('items not set to from memory show the score key as before', async () => {
    await open(false);
    expect(screen.getByRole('button', { name: 'Score' })).toBeVisible();
    expect(screen.queryByText('From memory')).toBeNull();
  });
});
