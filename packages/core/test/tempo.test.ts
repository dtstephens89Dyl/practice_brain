import { describe, expect, it } from 'vitest';
import { atGoal, nudgeTempo } from '../src/index';

describe('tempo nudge', () => {
  it('nudge steps by 4 and clamps to 20 to 400', () => {
    expect(nudgeTempo(112, 1)).toBe(116);
    expect(nudgeTempo(112, -1)).toBe(108);
    expect(nudgeTempo(398, 1)).toBe(400);
    expect(nudgeTempo(400, 1)).toBe(400);
    expect(nudgeTempo(22, -1)).toBe(20);
    expect(nudgeTempo(20, -1)).toBe(20);
    expect(nudgeTempo(undefined, 1)).toBe(60);
    expect(nudgeTempo(undefined, -1)).toBe(60);
  });

  it('is at goal from the target up', () => {
    expect(atGoal(132, 132)).toBe(true);
    expect(atGoal(136, 132)).toBe(true);
    expect(atGoal(128, 132)).toBe(false);
    expect(atGoal(128, undefined)).toBe(false);
  });
});
