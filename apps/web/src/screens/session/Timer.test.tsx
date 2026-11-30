import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

afterEach(() => {
  vi.useRealTimers();
});

async function startItem() {
  const { services, sessionId } = await seedSession(['A Dorian', 'Blues lick'], {
    now: () => new Date(),
  });
  renderWithServices(<SessionScreen sessionId={sessionId} onExit={() => {}} />, services);
  const start = await screen.findByRole('button', { name: 'Start item' });
  // Fake the clock only once the screen has loaded (findBy polls with real timers).
  vi.useFakeTimers({ now: Date.now() }); // the real clock, which the seeded session used
  fireEvent.click(start);
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe('Timer', () => {
  it('timer shows mm:ss and counts down', async () => {
    await startItem();
    expect(screen.getByRole('timer')).toHaveTextContent('5:00');
    advance(1000);
    expect(screen.getByRole('timer')).toHaveTextContent('4:59');
    advance(64_000);
    expect(screen.getByRole('timer')).toHaveTextContent('3:55');
  });

  it('time-up switches the timer to the learning colour', async () => {
    await startItem();
    expect(screen.getByRole('timer')).toHaveClass('timer--countdown');
    advance(300_000);
    expect(screen.getByRole('timer')).toHaveTextContent('0:00');
    expect(screen.getByRole('timer')).toHaveClass('timer--time-up');
    expect(document.querySelector('.session')).toHaveAttribute('data-phase', 'time-up');

    advance(60_000);
    expect(screen.getByRole('timer')).toHaveTextContent('+1:00');
    expect(screen.getByRole('timer')).toHaveClass('timer--overtime');
  });

  it('pausing freezes the timer and shows paused', async () => {
    await startItem();
    advance(10_000);
    click('Pause');
    expect(screen.getByText('paused')).toBeInTheDocument();
    const frozen = screen.getByRole('timer').textContent;
    advance(120_000);
    expect(screen.getByRole('timer').textContent).toBe(frozen);

    click('Resume');
    expect(screen.queryByText('paused')).not.toBeInTheDocument();
    advance(5_000);
    expect(screen.getByRole('timer')).toHaveTextContent('4:45');
  });
});
