import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { seedSession } from '../../test/session';
import { TEST_NOW, renderWithServices, testServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';
import { WrapUp } from './WrapUp';

const press = (key: string) => fireEvent.keyDown(window, { key });

describe('Back into context (NOT-8)', () => {
  it('wrap-up suggests playing a clean spot in context', async () => {
    const user = userEvent.setup();
    const services = testServices();
    const { items, sessions } = services.repositories;
    const parent = await items.create({
      name: 'Night tune',
      type: 'song',
      status: 'learning',
      tonality: 'minor',
      keys: [],
      tags: [],
      tempo: 110,
      targetTempo: 120,
    });
    const spot = await items.create({
      name: 'Night tune · bars 9–12',
      type: 'song',
      status: 'learning',
      tonality: 'minor',
      keys: [],
      tags: [],
      tempo: 120,
      targetTempo: 120,
      parentId: parent.id,
      bars: { start: 9, end: 12 },
    });
    // Nailed at goal in three sessions; the last is this one.
    let last;
    for (const seed of [1, 2, 3]) {
      last = await sessions.create({
        mode: 'practice',
        lengthMinutes: 15,
        seed,
        status: 'completed',
        startedAt: TEST_NOW.toISOString(),
      });
      const [e] = await sessions.createEntries([
        { sessionId: last.id, itemId: spot.id, position: 0, plannedSeconds: 300 },
      ]);
      if (e !== undefined)
        await sessions.updateEntry(e.id, { outcome: 'nailed', tempoEnd: 120, actualSeconds: 300 });
    }
    if (last === undefined) return;
    renderWithServices(<WrapUp session={last} saved={() => Promise.resolve()} />, services);
    expect(
      await screen.findByText('Bars 9–12 are clean at goal. Play them in the full song next time.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mark Known' }));
    await waitFor(async () => {
      expect((await items.get(spot.id))?.status).toBe('known');
      expect((await items.get(parent.id))?.cleanSpots).toEqual([{ start: 9, end: 12 }]);
    });
  });

  it('the parent shows the clean spot once', async () => {
    const seeded = await seedSession(['Night tune', 'Blues lick']);
    const { items } = seeded.services.repositories;
    const parentId = seeded.itemIds[0] ?? '';
    await items.update(parentId, { cleanSpots: [{ start: 9, end: 12 }] });
    const { unmount } = renderWithServices(
      <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
      seeded.services,
    );
    expect(await screen.findByText('Spot clean: bars 9–12')).toHaveClass('pencil-note');

    press(' ');
    press('2'); // Done
    await waitFor(async () => expect((await items.get(parentId))?.cleanSpots).toBeUndefined());
    unmount();

    // The next session has nothing to say about it.
    const { sessions } = seeded.services.repositories;
    const next = await sessions.create({
      mode: 'practice',
      lengthMinutes: 15,
      seed: 2,
      status: 'in-progress',
      startedAt: new Date().toISOString(),
    });
    await sessions.createEntries([
      { sessionId: next.id, itemId: parentId, position: 0, plannedSeconds: 300 },
    ]);
    renderWithServices(<SessionScreen sessionId={next.id} onExit={() => {}} />, seeded.services);
    await screen.findByRole('heading', { name: 'Night tune' });
    expect(screen.queryByText(/Spot clean/)).not.toBeInTheDocument();
  });
});
