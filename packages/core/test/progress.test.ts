import { describe, expect, it } from 'vitest';
import type { SessionStatus } from '../src/model';
import { practisedDaysThisWeek, sessionsThisWeek, weekStart } from '../src/progress';

// Dates are built in local time, the way the week boxes read them.
const local = (day: number, hour = 12) => new Date(2026, 10, day, hour);
const session = (date: Date, status: SessionStatus = 'completed') => ({
  status,
  startedAt: date.toISOString(),
});

// Wednesday 2 December 2026; the week runs Mon 30 Nov to Sun 6 Dec.
const NOW = new Date(2026, 11, 2, 18);

describe('sessions this week', () => {
  it('counts completed sessions in the current ISO week', () => {
    const sessions = [
      session(local(30, 8)),
      session(local(30, 19)),
      session(new Date(2026, 11, 2, 7)),
      session(new Date(2026, 11, 6, 23)), // Sunday, later this week
      session(local(23)), // last week
      session(new Date(2026, 11, 7, 9)), // next week
    ];
    expect(sessionsThisWeek(sessions, NOW)).toBe(4);
    expect(practisedDaysThisWeek(sessions, NOW)).toEqual([
      true,
      false,
      true,
      false,
      false,
      false,
      true,
    ]);
  });

  it('abandoned sessions do not count', () => {
    const sessions = [
      session(local(30), 'abandoned'),
      session(local(30), 'in-progress'),
      { ...session(local(30)), deletedAt: local(30).toISOString() },
    ];
    expect(sessionsThisWeek(sessions, NOW)).toBe(0);
    expect(practisedDaysThisWeek(sessions, NOW).some(Boolean)).toBe(false);
  });

  it('week starts on Monday in local time', () => {
    expect(weekStart(NOW)).toEqual(new Date(2026, 10, 30, 0, 0, 0));
    // Sunday belongs to the week that started the Monday before.
    expect(weekStart(new Date(2026, 11, 6, 23, 59))).toEqual(new Date(2026, 10, 30));
    // Monday just after midnight starts a new week.
    expect(weekStart(new Date(2026, 11, 7, 0, 1))).toEqual(new Date(2026, 11, 7));
    expect(sessionsThisWeek([session(new Date(2026, 10, 29, 23, 59))], NOW)).toBe(0);
    expect(sessionsThisWeek([session(new Date(2026, 10, 30, 0, 1))], NOW)).toBe(1);
  });
});
