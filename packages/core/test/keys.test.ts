import { describe, expect, it } from 'vitest';
import { KEYS, formatKey, normalizeItem, parseKey, sortKeys } from '../src/index';
import { newItem } from './fixtures';

describe('keys', () => {
  it('formats sharps and flats with symbols', () => {
    expect(formatKey('C#')).toBe('C♯');
    expect(formatKey('Bb')).toBe('B♭');
    expect(formatKey('E')).toBe('E');
    expect(formatKey('F##')).toBe('F♯♯');
    expect(formatKey('H')).toBe('H');
    expect(KEYS.map(formatKey)).toEqual([
      'C', 'C♯', 'D♭', 'D', 'D♯', 'E♭', 'E', 'F', 'F♯', 'G♭', 'G', 'G♯', 'A♭', 'A', 'A♯', 'B♭', 'B',
    ]);
  });

  it('parses typed keys in any case', () => {
    expect(parseKey('bb')).toBe('Bb');
    expect(parseKey('BB')).toBe('Bb');
    expect(parseKey('F#')).toBe('F#');
    expect(parseKey(' f# ')).toBe('F#');
    expect(parseKey('e♭')).toBe('Eb');
    expect(parseKey('C♯')).toBe('C#');
    expect(parseKey('a')).toBe('A');
    for (const k of KEYS) expect(parseKey(k)).toBe(k);
    expect(normalizeItem(newItem({ keys: ['bb', 'F#', 'a'], currentKey: 'f#' }))).toMatchObject({
      keys: ['Bb', 'F#', 'A'],
      currentKey: 'F#',
    });
  });

  it('rejects names that are not keys', () => {
    expect(parseKey('H')).toBeUndefined();
    expect(parseKey('Cb')).toBeUndefined();
    expect(parseKey('E#')).toBeUndefined();
    expect(parseKey('Am')).toBeUndefined();
    expect(parseKey('')).toBeUndefined();
    expect(normalizeItem(newItem({ keys: ['H', 'a'] })).keys).toEqual(['H', 'A']);
    expect(sortKeys(['H', 'Bb', 'C'])).toEqual(['C', 'Bb', 'H']);
  });
});
