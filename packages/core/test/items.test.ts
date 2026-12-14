import { describe, expect, it } from 'vitest';
import { normalizeItem, otherStatus, statusPatch, validateItem } from '../src/index';
import { newItem } from './fixtures';

describe('library items', () => {
  it('validateItem rejects an empty name', () => {
    expect(validateItem(newItem({ name: '' })).name).toBe('Give it a name.');
    expect(validateItem(newItem({ name: '   ' })).name).toBe('Give it a name.');
    expect(validateItem(newItem({ name: 'A Dorian' }))).toEqual({});
  });

  it('validateItem rejects tempo outside 20 to 400', () => {
    expect(validateItem(newItem({ tempo: 19 })).tempo).toBe('Tempo should be 20–400 bpm.');
    expect(validateItem(newItem({ tempo: 401 })).tempo).toBe('Tempo should be 20–400 bpm.');
    expect(validateItem(newItem({ targetTempo: 500 })).targetTempo).toBe(
      'Tempo should be 20–400 bpm.',
    );
    expect(validateItem(newItem({ tempo: Number.NaN })).tempo).toBeDefined();
    expect(validateItem(newItem({ tempo: 20, targetTempo: 400 }))).toEqual({});
    expect(validateItem(newItem({ tempo: undefined, targetTempo: undefined }))).toEqual({});
  });

  it('current key defaults to the first key', () => {
    expect(normalizeItem(newItem({ keys: ['E', 'A'], currentKey: undefined })).currentKey).toBe('E');
    expect(normalizeItem(newItem({ keys: ['E', 'A'], currentKey: 'A' })).currentKey).toBe('A');
    expect(normalizeItem(newItem({ keys: ['E', 'A'], currentKey: 'G' })).currentKey).toBe('E');
    expect('currentKey' in normalizeItem(newItem({ keys: [], currentKey: undefined }))).toBe(false);
  });

  it('normalizeItem trims the name and cleans keys and tags', () => {
    const item = normalizeItem(
      newItem({ name: '  Blues lick ', keys: [' A', '', 'A', 'D '], tags: ['bends', ' bends'] }),
    );
    expect(item.name).toBe('Blues lick');
    expect(item.keys).toEqual(['A', 'D']);
    expect(item.tags).toEqual(['bends']);
  });

  it('normalizeItem keeps a chart on songs only and drops an empty one', () => {
    const chart = { source: '[G]Morning' };
    expect(normalizeItem(newItem({ type: 'song', chart })).chart).toEqual(chart);
    expect('chart' in normalizeItem(newItem({ type: 'lick', chart }))).toBe(false);
    expect('chart' in normalizeItem(newItem({ type: 'song', chart: { source: '  ' } }))).toBe(false);
  });
});

describe('status changes', () => {
  it('changing status sets statusChangedAt', () => {
    const now = new Date('2026-11-30T09:00:00.000Z');
    expect(statusPatch({ status: 'learning' }, 'known', now)).toEqual({
      status: 'known',
      statusChangedAt: '2026-11-30T09:00:00.000Z',
    });
    expect(statusPatch({ status: 'known' }, 'known', now)).toEqual({});
    expect(otherStatus('known')).toBe('learning');
  });
});
