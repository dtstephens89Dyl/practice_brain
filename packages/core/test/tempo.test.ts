import { describe, expect, it } from 'vitest';
import {
  LADDER_DOWN,
  LADDER_UP,
  MAX_PLAYBACK_SPEED,
  MIN_PLAYBACK_SPEED,
  atGoal,
  nudgeTempo,
  playbackSpeed,
} from '../src/index';

describe('tempo nudge', () => {
  it('clean steps up 4 and miss steps down 8 within 20 to 400', () => {
    expect(LADDER_UP).toBe(4);
    expect(LADDER_DOWN).toBe(8);
    expect(nudgeTempo(112, 1)).toBe(116);
    expect(nudgeTempo(112, -1)).toBe(104);
    expect(nudgeTempo(398, 1)).toBe(400);
    expect(nudgeTempo(400, 1)).toBe(400);
    expect(nudgeTempo(26, -1)).toBe(20);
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
