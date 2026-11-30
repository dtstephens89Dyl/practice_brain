import { afterEach, describe, expect, it } from 'vitest';
import { readDarkMode, THEME_STORAGE_KEY } from './theme';

afterEach(() => localStorage.clear());

describe('stored theme', () => {
  it('a saved stage preference opens in dark mode', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'stage');
    expect(readDarkMode()).toBe(true);

    localStorage.setItem(THEME_STORAGE_KEY, 'paper');
    expect(readDarkMode()).toBe(false);

    localStorage.removeItem(THEME_STORAGE_KEY);
    expect(readDarkMode()).toBe(false);
  });
});
