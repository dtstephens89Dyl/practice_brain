import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

describe('Clean tempo on the session screen (PRG-5)', () => {
  it('shows the clean tempo under the working tempo and rings clean points', async () => {
    const seeded = await seedSession(['A Dorian']);
    const { sessions } = seeded.services.repositories;
    const itemId = seeded.itemIds[0] ?? '';
    for (const [outcome, tempoEnd] of [
      ['nailed', 112],
      ['done', 120],
    ] as const) {
      const earlier = await sessions.create({
        mode: 'practice',
        lengthMinutes: 15,
        seed: tempoEnd,
        status: 'completed',
        startedAt: new Date().toISOString(),
      });
      const [e] = await sessions.createEntries([
        { sessionId: earlier.id, itemId, position: 0, plannedSeconds: 300 },
      ]);
      if (e !== undefined) await sessions.updateEntry(e.id, { outcome, tempoEnd });
    }
    renderWithServices(
      <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
      seeded.services,
    );
    expect(await screen.findByText('Clean 112')).toHaveClass('tempo__clean');
    expect(
      screen.getByRole('img', { name: 'Tempo, last 2 sessions: 112 clean, 120' }),
    ).toBeInTheDocument();
    expect(document.querySelectorAll('.sparkline__clean')).toHaveLength(1);
  });

  it('shows no clean tempo before a Nailed rep', async () => {
    const seeded = await seedSession(['A Dorian']);
    renderWithServices(
      <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
      seeded.services,
    );
    await screen.findByRole('button', { name: 'Start item' });
    expect(document.querySelector('.tempo__clean')).toBeNull();
  });
});
