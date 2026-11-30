import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

afterEach(() => {
  vi.useRealTimers();
});

async function open(tempo?: number, targetTempo?: number) {
  const seeded = await seedSession(['A Dorian', 'Blues lick'], { now: () => new Date() });
  const { items } = seeded.services.repositories;
  await items.update(seeded.itemIds[0] ?? '', { tempo, targetTempo });
  renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  await screen.findByRole('button', { name: 'Start item' });
  return seeded;
}

const tempoNow = () => document.querySelector('.tempo__now')?.textContent;
const up = () => fireEvent.click(screen.getByRole('button', { name: 'Clean +4' }));
const phase = () => document.querySelector('.session')?.getAttribute('data-phase');

describe('Tempo nudge', () => {
  it('plus key raises the tempo by 4', async () => {
    await open(112, 132);
    expect(tempoNow()).toBe('112');
    up();
    expect(tempoNow()).toBe('116');
    expect(screen.getByText('/ 132 goal')).toBeInTheDocument();
  });

  it('miss key lowers the tempo by 8', async () => {
    await open(112, 132);
    fireEvent.click(screen.getByRole('button', { name: 'Miss −8' }));
    expect(tempoNow()).toBe('104');
    // ← is still the miss key, → the clean key.
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(tempoNow()).toBe('96');
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(tempoNow()).toBe('100');
    expect(screen.queryByText('Hold')).toBeNull();
  });

  it('tension shows hold on the readout', async () => {
    const seeded = await seedSession(['A Dorian', 'Blues lick'], { now: () => new Date() });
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
    await sessions.updateEntry(e?.id ?? '', { outcome: 'done', tension: true });
    renderWithServices(
      <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
      seeded.services,
    );
    await screen.findByRole('button', { name: 'Start item' });
    const hold = screen.getByText('Hold');
    expect(hold).toHaveClass('tempo__hold');
    expect(hold.closest('.readout')).not.toBeNull();
    // Clean +4 still works.
    up();
    expect(tempoNow()).toBe('104');
  });

  it('shows the at-goal tick when tempo reaches target', async () => {
    await open(124, 132);
    expect(screen.queryByText('at goal')).not.toBeInTheDocument();
    up();
    expect(screen.queryByText('at goal')).not.toBeInTheDocument();
    up();
    expect(tempoNow()).toBe('132');
    expect(screen.getByText('✓').closest('.tempo__tick')).toBeInTheDocument();
    expect(screen.getByText('at goal')).toBeInTheDocument();
  });

  it('no tempo starts at 60 on first nudge', async () => {
    await open(undefined, undefined);
    expect(tempoNow()).toBe('—');
    expect(screen.getByText('bpm')).toBeInTheDocument();
    up();
    expect(tempoNow()).toBe('60');
  });

  it('the nudged tempo saves as tempoEnd', async () => {
    const { services, sessionId, itemIds } = await open(100, 120);
    fireEvent.click(screen.getByRole('button', { name: 'Start item' }));
    up();
    up();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await vi.waitFor(async () => {
      const [entry] = await services.repositories.sessions.listEntries(sessionId);
      expect(entry).toMatchObject({ tempoStart: 100, tempoEnd: 108 });
    });
    expect((await services.repositories.items.get(itemIds[0] ?? ''))?.tempo).toBe(108);
  });

  it('a nudge during logging restarts the 4 seconds', async () => {
    const { services, sessionId } = await open(100, 120);
    vi.useFakeTimers({ now: Date.now() }); // the real clock, which the seeded session used
    fireEvent.click(screen.getByRole('button', { name: 'Start item' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nailed it' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(phase()).toBe('logging');

    up();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
    });
    expect(phase()).toBe('logging');
    expect(screen.getByText('Clean at 104. Try 108 next time.')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000);
    });
    expect(phase()).toBe('up-next');
    const [entry] = await services.repositories.sessions.listEntries(sessionId);
    expect(entry).toMatchObject({ outcome: 'nailed', tempoEnd: 104 });
  });
});
