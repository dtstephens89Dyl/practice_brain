import { describe, expect, it } from 'vitest';
import { applyOutcome, rotatesKeys } from '../src/index';
import { storedItem } from './fixtures';

const now = new Date('2026-11-30T09:00:00.000Z');
const scale = storedItem({ type: 'scale', keys: ['C', 'Db', 'D'], currentKey: 'C' });

describe('rotate through keys (GEN-7)', () => {
  it('logging moves a rotating item to its next key', () => {
    expect(applyOutcome(scale, { outcome: 'done', key: 'C' }, now).currentKey).toBe('Db');
    expect(applyOutcome(scale, { outcome: 'struggled', key: 'Db' }, now).currentKey).toBe('D');
    const song = storedItem({ type: 'song', keys: ['E', 'A'], currentKey: 'E', rotateKeys: true });
    expect(applyOutcome(song, { outcome: 'nailed', key: 'E' }, now).currentKey).toBe('A');
  });

  it('the last key wraps to the first', () => {
    expect(applyOutcome(scale, { outcome: 'nailed', key: 'D' }, now).currentKey).toBe('C');
  });

  it('skipping does not rotate the key', () => {
    expect(applyOutcome(scale, { outcome: 'skipped', key: 'C' }, now).currentKey).toBe('C');
  });

  it('rotation is on by default for scales only', () => {
    expect(rotatesKeys({ type: 'scale' })).toBe(true);
    expect(rotatesKeys({ type: 'song' })).toBe(false);
    expect(rotatesKeys({ type: 'scale', rotateKeys: false })).toBe(false);
    const off = storedItem({ type: 'scale', keys: ['C', 'D'], currentKey: 'C', rotateKeys: false });
    expect(applyOutcome(off, { outcome: 'done', key: 'D' }, now).currentKey).toBe('D');
    const oneKey = storedItem({ type: 'scale', keys: ['C'], currentKey: 'C' });
    expect(applyOutcome(oneKey, { outcome: 'done', key: 'C' }, now).currentKey).toBe('C');
  });
});
