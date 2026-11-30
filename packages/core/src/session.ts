/**
 * The session state machine (design bible, "Session screen states"). A pure
 * reducer: every event that touches the clock carries its own timestamp
 * (`at`, epoch ms), so the timer is computed from timestamps, never ticks.
 */
import type { Outcome } from './model';

export type SessionPhase =
  | 'ready'
  | 'playing'
  | 'time-up'
  | 'logging'
  | 'up-next'
  | 'paused'
  | 'wrap-up';

/** The current item's timer: time run before the last start, plus the running stretch. */
export interface ItemTimer {
  plannedMs: number;
  /** Time run in finished stretches (between start/resume and pause). */
  elapsedMs: number;
  /** Epoch ms when the current stretch began; undefined while stopped. */
  runningSince?: number;
  /** Epoch ms when the timer first reached zero. */
  timeUpAt?: number;
}

export interface SessionState {
  phase: SessionPhase;
  /** 0-based index of the current entry. */
  index: number;
  /** Number of entries in the session. */
  count: number;
  /** Planned seconds for each entry, by index. */
  plannedSeconds: readonly number[];
  timer: ItemTimer;
  /** The phase to return to on resume. */
  pausedFrom?: Exclude<SessionPhase, 'paused' | 'wrap-up'>;
  /** The key pressed for the current item, while Logging. */
  outcome?: Outcome;
}

export type SessionEvent =
  | { type: 'start'; at: number }
  | { type: 'tick'; at: number }
  | { type: 'log'; outcome: Outcome; at: number }
  | { type: 'advance' }
  | { type: 'next' }
  | { type: 'pause'; at: number }
  | { type: 'resume'; at: number }
  | { type: 'end'; at: number };

const newTimer = (plannedSeconds = 0): ItemTimer => ({
  plannedMs: plannedSeconds * 1000,
  elapsedMs: 0,
});

/** The state for a session's first item, or for the first unlogged one. */
export function initialSessionState(
  plannedSeconds: readonly number[],
  startIndex = 0,
): SessionState {
  if (plannedSeconds.length === 0 || startIndex >= plannedSeconds.length) {
    return {
      phase: 'wrap-up',
      index: plannedSeconds.length,
      count: plannedSeconds.length,
      plannedSeconds,
      timer: newTimer(),
    };
  }
  return {
    phase: 'ready',
    index: startIndex,
    count: plannedSeconds.length,
    plannedSeconds,
    timer: newTimer(plannedSeconds[startIndex]),
  };
}

/** Milliseconds the current item's timer has run, at `at`. */
export function elapsedMs(timer: ItemTimer, at: number): number {
  return timer.elapsedMs + (timer.runningSince === undefined ? 0 : Math.max(0, at - timer.runningSince));
}

/** Milliseconds left on the current item (negative once past zero). */
export function remainingMs(timer: ItemTimer, at: number): number {
  return timer.plannedMs - elapsedMs(timer, at);
}

/** Seconds of time-up that pass before the timer starts counting overtime. */
export const OVERTIME_AFTER_MS = 60_000;

export type TimerMode = 'countdown' | 'time-up' | 'overtime';

/**
 * What the timer shows at `at`: the countdown, then 0:00 at time-up, then
 * (after 60 s of time-up) the overtime counting up.
 */
export function timerReading(timer: ItemTimer, at: number): { mode: TimerMode; ms: number } {
  const left = remainingMs(timer, at);
  if (left > 0) return { mode: 'countdown', ms: left };
  const over = -left;
  if (over >= OVERTIME_AFTER_MS) return { mode: 'overtime', ms: over };
  return { mode: 'time-up', ms: 0 };
}

/** Whole seconds played on the item, overtime included (saved as actualSeconds). */
export function actualSeconds(timer: ItemTimer, at: number): number {
  return Math.round(elapsedMs(timer, at) / 1000);
}

function stop(timer: ItemTimer, at: number): ItemTimer {
  if (timer.runningSince === undefined) return timer;
  return { ...timer, elapsedMs: elapsedMs(timer, at), runningSince: undefined };
}

function run(timer: ItemTimer, at: number): ItemTimer {
  return timer.runningSince === undefined ? { ...timer, runningSince: at } : timer;
}

/** Moves to time-up when the running timer has reached zero. */
function checkTimeUp(state: SessionState, at: number): SessionState {
  if (state.phase !== 'playing' || remainingMs(state.timer, at) > 0) return state;
  const timeUpAt = (state.timer.runningSince ?? at) + (state.timer.plannedMs - state.timer.elapsedMs);
  return { ...state, phase: 'time-up', timer: { ...state.timer, timeUpAt } };
}

export function sessionReducer(state: SessionState, event: SessionEvent): SessionState {
  switch (event.type) {
    case 'start':
      if (state.phase !== 'ready') return state;
      return checkTimeUp({ ...state, phase: 'playing', timer: run(state.timer, event.at) }, event.at);

    case 'tick':
      return checkTimeUp(state, event.at);

    case 'log': {
      const s = checkTimeUp(state, event.at);
      if (s.phase !== 'playing' && s.phase !== 'time-up') return state;
      return { ...s, phase: 'logging', outcome: event.outcome, timer: stop(s.timer, event.at) };
    }

    case 'advance': {
      if (state.phase !== 'logging') return state;
      const last = state.index >= state.count - 1;
      return { ...state, phase: last ? 'wrap-up' : 'up-next', outcome: undefined };
    }

    case 'next': {
      if (state.phase !== 'up-next') return state;
      const index = state.index + 1;
      return { ...state, phase: 'ready', index, timer: newTimer(state.plannedSeconds[index]) };
    }

    case 'pause': {
      if (state.phase !== 'ready' && state.phase !== 'playing' && state.phase !== 'time-up') {
        return state;
      }
      const s = checkTimeUp(state, event.at);
      return {
        ...s,
        phase: 'paused',
        pausedFrom: s.phase as 'ready' | 'playing' | 'time-up',
        timer: stop(s.timer, event.at),
      };
    }

    case 'resume': {
      if (state.phase !== 'paused' || state.pausedFrom === undefined) return state;
      const phase = state.pausedFrom;
      const timer = phase === 'ready' ? state.timer : run(state.timer, event.at);
      return { ...state, phase, pausedFrom: undefined, timer };
    }

    case 'end':
      if (state.phase === 'wrap-up') return state;
      return { ...state, phase: 'wrap-up', pausedFrom: undefined, timer: stop(state.timer, event.at) };
  }
}
