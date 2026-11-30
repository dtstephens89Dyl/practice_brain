import { describe, expect, it } from 'vitest';
import { cleanAnswer, lastNextTime, pinSuggestion, type Session, type SessionEntry } from '../src/index';

const entry = (position: number, outcome: SessionEntry['outcome'], itemId: string) =>
  ({ position, outcome, itemId }) as SessionEntry;
const session = (startedAt: string, next?: string, status: Session['status'] = 'completed') =>
  ({ startedAt, status, ...(next === undefined ? {} : { reflection: { next } }) }) as Session;

describe('reflection', () => {
  it('suggests the last item logged struggled, else none', () => {
    expect(pinSuggestion([entry(0, 'struggled', 'a'), entry(2, 'struggled', 'c'), entry(1, 'done', 'b')])).toBe('c');
    expect(pinSuggestion([entry(0, 'done', 'a')])).toBeUndefined();
  });

  it("finds the latest finished session's next-time answer", () => {
    expect(
      lastNextTime([
        session('2026-11-28T09:00:00Z', 'old'),
        session('2026-11-29T09:00:00Z', 'newer'),
        session('2026-11-30T09:00:00Z', 'running', 'in-progress'),
      ]),
    ).toBe('newer');
    expect(lastNextTime([session('2026-11-28T09:00:00Z', 'old'), session('2026-11-29T09:00:00Z')])).toBeUndefined();
  });

  it('caps answers at 80 characters and drops empty ones', () => {
    expect(cleanAnswer('  ')).toBeUndefined();
    expect(cleanAnswer('x'.repeat(90))).toHaveLength(80);
  });
});
