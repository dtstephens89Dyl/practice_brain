import { describe, expect, it } from 'vitest';
import type { Outcome, SessionEntry } from '../src/model';
import { practiceSeconds, practiceSecondsThisWeek, practiceTimeLabel } from '../src/practiceTime';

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
