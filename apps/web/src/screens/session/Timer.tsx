import { timerReading, type ItemTimer } from '@practice-brain/core';
import { formatClock } from './format';

interface TimerProps {
  timer: ItemTimer;
  /** The time to read the timer at, epoch ms. */
  at: number;
  paused: boolean;
}

/**
 * The big countdown. At zero it turns --learning (one soft pulse); after 60 s
 * of time-up it counts the overtime up in --ink-soft, e.g. "+1:00".
 */
export function Timer({ timer, at, paused }: TimerProps) {
  const { mode, ms } = timerReading(timer, at);
  const text = mode === 'overtime' ? formatClock(-ms) : formatClock(ms);
  return (
    <>
      <span className={`timer timer--${mode}`} role="timer" aria-live="off">
        {text}
      </span>
      {paused && <span className="paused-mark">paused</span>}
    </>
  );
}
