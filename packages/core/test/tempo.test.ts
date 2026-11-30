import { describe, expect, it } from 'vitest';
import {
  MAX_PLAYBACK_SPEED,
  MIN_PLAYBACK_SPEED,
  atGoal,
  nudgeTempo,
  playbackSpeed,
} from '../src/index';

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

describe('playback speed', () => {
  it('playback speed ratio is item tempo over score tempo', () => {
    expect(playbackSpeed(60, 120)).toBe(0.5);
    expect(playbackSpeed(96, 120)).toBeCloseTo(0.8);
    expect(playbackSpeed(180, 120)).toBe(1.5);
    expect(playbackSpeed(undefined, 120)).toBe(1);
    expect(playbackSpeed(100, undefined)).toBe(1);
    expect(playbackSpeed(20, 400)).toBe(MIN_PLAYBACK_SPEED);
    expect(playbackSpeed(400, 40)).toBe(MAX_PLAYBACK_SPEED);
  });
});
