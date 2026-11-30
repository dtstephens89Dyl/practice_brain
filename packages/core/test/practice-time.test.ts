import { describe, expect, it } from 'vitest';
import type { Outcome, SessionEntry } from '../src/model';
import {
  milestoneCrossed,
  milestoneLine,
  nextMilestone,
  practiceSeconds,
  practiceSecondsThisWeek,
  practiceTimeLabel,
} from '../src/practiceTime';
import { wrapUpSummary } from '../src/wrapup';

const NOW = new Date(2026, 10, 30, 12); // Monday 30 Nov, local time

function entry(
  outcome: Outcome | undefined,
  actualSeconds: number | undefined,
  at = NOW,
): Pick<SessionEntry, 'outcome' | 'actualSeconds' | 'updatedAt' | 'deletedAt'> {
  return { outcome, actualSeconds, updatedAt: at.toISOString() };
}

describe('practice time', () => {
  it('practice time sums logged entries including overtime', () => {
    const entries = [
      entry('nailed', 300),
      entry('done', 420), // two minutes of overtime
      entry('struggled', 180),
      entry(undefined, 300), // not played yet
      { ...entry('done', 600), deletedAt: NOW.toISOString() },
    ];
    expect(practiceSeconds(entries)).toBe(900);
  });

  it('skipped entries add no practice time', () => {
    expect(practiceSeconds([entry('skipped', 300), entry('done', 120)])).toBe(120);
  });

  it('counts this week from Monday, local time', () => {
    const sunday = new Date(2026, 10, 29, 20);
    const entries = [entry('done', 3600, sunday), entry('done', 7500, NOW)];
    expect(practiceSecondsThisWeek(entries, NOW)).toBe(7500);
    expect(practiceSeconds(entries)).toBe(11_100);
  });

  it('labels hours and minutes', () => {
    expect(practiceTimeLabel(42 * 3600 + 10 * 60 + 59)).toBe('42 h 10 min');
    expect(practiceTimeLabel(2 * 3600 + 5 * 60)).toBe('2 h 5 min');
    expect(practiceTimeLabel(2 * 3600)).toBe('2 h');
    expect(practiceTimeLabel(35 * 60)).toBe('35 min');
    expect(practiceTimeLabel(0)).toBe('0 min');
  });
});

describe('milestones', () => {
  it('milestones are 10 25 50 100 then every 100 hours', () => {
    const seen: number[] = [];
    for (let m = nextMilestone(0); m <= 500; m = nextMilestone(m + 1)) seen.push(m);
    expect(seen).toEqual([10, 25, 50, 100, 200, 300, 400, 500]);
    expect(nextMilestone(101)).toBe(200);
    expect(milestoneLine(100)).toBe('100 hours practised.');
  });

  it('a session crossing a milestone reports it once', () => {
    const h = (hours: number) => hours * 3600;
    expect(milestoneCrossed(h(9.5), h(10.5))).toBe(10);
    expect(milestoneCrossed(h(9.5), h(10))).toBe(10); // landing on it counts
    expect(milestoneCrossed(h(10), h(11))).toBeUndefined(); // already shown
    expect(milestoneCrossed(h(11), h(24))).toBeUndefined();
    expect(milestoneCrossed(h(199), h(201))).toBe(200);
    // A session that passes two reports only the higher.
    expect(milestoneCrossed(h(24), h(51))).toBe(50);

    // Worked out from this session's place in the history, so reopening the
    // wrap-up after later sessions gives the same answer.
    const at = (s: number) => new Date(Date.UTC(2026, 10, 1) + s * 1000).toISOString();
    const logged = (sessionId: string, seconds: number, t: number): SessionEntry => ({
      id: `${sessionId}-${t}`,
      sessionId,
      itemId: 'dorian',
      position: 0,
      plannedSeconds: 300,
      outcome: 'done',
      actualSeconds: seconds,
      createdAt: at(t),
      updatedAt: at(t),
    });
    const earlier = logged('s1', h(9.9), 1);
    const crossing = logged('s2', h(0.2), 2);
    const later = logged('s3', h(0.5), 3);
    const all = [earlier, crossing, later];
    const summary = (entries: SessionEntry[]) =>
      wrapUpSummary({ entries, allEntries: all, items: [], now: new Date(at(4)) });
    expect(summary([crossing]).milestone).toBe(10);
    expect(summary([later]).milestone).toBeUndefined();
    expect(summary([earlier]).milestone).toBeUndefined();
  });
});
