import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TEST_NOW, renderWithServices, testServices } from '../test/services';
import { TempoHistory } from './TempoHistory';

describe('TempoHistory', () => {
  it("lists the values and marks today's point", async () => {
    const services = testServices();
    const { sessions } = services.repositories;
    for (const tempo of [100, 104, 108]) {
      const session = await sessions.create({
        mode: 'practice',
        lengthMinutes: 15,
        seed: tempo,
        status: 'completed',
        startedAt: TEST_NOW.toISOString(),
      });
      const [entry] = await sessions.createEntries([
        { sessionId: session.id, itemId: 'dorian', position: 0, plannedSeconds: 300 },
      ]);
      if (entry !== undefined)
        await sessions.updateEntry(entry.id, { outcome: 'done', tempoEnd: tempo });
    }
    renderWithServices(<TempoHistory itemId="dorian" />, services);
    expect(await screen.findByText('100 · 104 · 108')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Tempo, last 3 sessions: 100, 104, 108' }),
    ).toBeInTheDocument();
    // All three were logged today (TEST_NOW), so each gets the filled dot.
    expect(document.querySelectorAll('.sparkline__today')).toHaveLength(3);
    expect(document.querySelector('.sparkline__line text, .sparkline__line line')).toBeNull();
  });
});
