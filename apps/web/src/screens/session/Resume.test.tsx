import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

describe('Resume', () => {
  it('a resumed session opens in Ready at the first unlogged entry', async () => {
    const seeded = await seedSession(['A Dorian', 'Blues lick', 'Spider']);
    const { sessions } = seeded.services.repositories;
    const [first] = await sessions.listEntries(seeded.sessionId);
    if (first !== undefined) await sessions.updateEntry(first.id, { outcome: 'done' });
    renderWithServices(
      <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
      seeded.services,
    );
    expect(await screen.findByRole('heading', { name: 'Blues lick' })).toBeInTheDocument();
    expect(screen.getByText('Item 2 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start item' })).toBeInTheDocument();
  });
});
