import { describe, expect, it } from 'vitest';
import {
  actualSeconds,
  initialSessionState,
  remainingMs,
  sessionReducer,
  timerReading,
  type SessionEvent,
  type SessionState,
} from '../src/index';

const T0 = Date.parse('2026-11-30T09:00:00.000Z');
const s = (sec: number) => T0 + sec * 1000;
const run = (state: SessionState, ...events: SessionEvent[]) => events.reduce(sessionReducer, state);

describe('session reducer', () => {
  it('reducer goes ready to playing on start', () => {
    const state = initialSessionState([300, 300]);
    expect(state.phase).toBe('ready');
    const playing = sessionReducer(state, { type: 'start', at: s(0) });
    expect(playing.phase).toBe('playing');
    expect(remainingMs(playing.timer, s(10))).toBe(290_000);
  });

  it('reducer goes playing to time-up when the timer reaches zero', () => {
    const playing = run(initialSessionState([300]), { type: 'start', at: s(0) });
    expect(sessionReducer(playing, { type: 'tick', at: s(299) }).phase).toBe('playing');
    const up = sessionReducer(playing, { type: 'tick', at: s(300) });
    expect(up.phase).toBe('time-up');
    expect(up.timer.timeUpAt).toBe(s(300));
  });

  it('reducer goes logging to up-next to ready for the next item', () => {
    const logging = run(
      initialSessionState([300, 240]),
      { type: 'start', at: s(0) },
      { type: 'log', outcome: 'done', at: s(100) },
    );
    expect(logging.phase).toBe('logging');
    expect(logging.outcome).toBe('done');
    const upNext = sessionReducer(logging, { type: 'advance' });
    expect(upNext.phase).toBe('up-next');
    const ready = sessionReducer(upNext, { type: 'next' });
    expect(ready).toMatchObject({ phase: 'ready', index: 1, timer: { plannedMs: 240_000, elapsedMs: 0 } });
  });

  it('reducer goes to wrap-up after the last item is logged', () => {
    const state = run(
      initialSessionState([300]),
      { type: 'start', at: s(0) },
      { type: 'tick', at: s(300) },
      { type: 'log', outcome: 'nailed', at: s(310) },
      { type: 'advance' },
    );
    expect(state.phase).toBe('wrap-up');
  });

  it('pause and resume return to the previous state', () => {
    const playing = run(initialSessionState([300]), { type: 'start', at: s(0) });
    const paused = sessionReducer(playing, { type: 'pause', at: s(60) });
    expect(paused.phase).toBe('paused');
    expect(remainingMs(paused.timer, s(500))).toBe(240_000);
    const resumed = sessionReducer(paused, { type: 'resume', at: s(500) });
    expect(resumed.phase).toBe('playing');
    expect(remainingMs(resumed.timer, s(510))).toBe(230_000);

    const ready = initialSessionState([300]);
    expect(run(ready, { type: 'pause', at: s(0) }, { type: 'resume', at: s(9) }).phase).toBe('ready');

    const up = run(playing, { type: 'tick', at: s(300) }, { type: 'pause', at: s(320) }, { type: 'resume', at: s(400) });
    expect(up.phase).toBe('time-up');
  });

  it('ignores events that do not fit the phase', () => {
    const ready = initialSessionState([300]);
    expect(sessionReducer(ready, { type: 'log', outcome: 'done', at: s(1) })).toBe(ready);
    expect(sessionReducer(ready, { type: 'next' })).toBe(ready);
    expect(initialSessionState([]).phase).toBe('wrap-up');
  });

  it('ending early goes to wrap-up', () => {
    const playing = run(initialSessionState([300, 300]), { type: 'start', at: s(0) });
    expect(sessionReducer(playing, { type: 'end', at: s(5) }).phase).toBe('wrap-up');
  });
});

describe('item timer', () => {
  it('remaining time is computed from start time and pauses', () => {
    const state = run(
      initialSessionState([300]),
      { type: 'start', at: s(0) },
      { type: 'pause', at: s(30) },
      { type: 'resume', at: s(90) },
      { type: 'pause', at: s(120) },
      { type: 'resume', at: s(1000) },
    );
    // 30 s + 30 s run; the 60 s and 880 s pauses don't count.
    expect(remainingMs(state.timer, s(1000))).toBe(240_000);
    expect(remainingMs(state.timer, s(1010))).toBe(230_000);
    expect(timerReading(state.timer, s(1010))).toEqual({ mode: 'countdown', ms: 230_000 });
  });

  it('overtime starts counting after 60 seconds of time-up', () => {
    const playing = run(initialSessionState([300]), { type: 'start', at: s(0) });
    expect(timerReading(playing.timer, s(300))).toEqual({ mode: 'time-up', ms: 0 });
    expect(timerReading(playing.timer, s(359))).toEqual({ mode: 'time-up', ms: 0 });
    expect(timerReading(playing.timer, s(360))).toEqual({ mode: 'overtime', ms: 60_000 });
    expect(timerReading(playing.timer, s(372))).toEqual({ mode: 'overtime', ms: 72_000 });

    const logged = run(playing, { type: 'tick', at: s(300) }, { type: 'log', outcome: 'done', at: s(372) });
    expect(actualSeconds(logged.timer, s(999))).toBe(372);
  });
});
