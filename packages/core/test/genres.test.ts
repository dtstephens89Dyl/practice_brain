import { describe, expect, it } from 'vitest';
import { GENRES, cleanGenre, genreChoices, normalizeItem } from '../src/index';
import { newItem } from './fixtures';

describe('genre', () => {
  it('stores a genre as typed with the first letter capitalised', () => {
    expect(cleanGenre('  neo soul ')).toBe('Neo soul');
    expect(cleanGenre('')).toBeUndefined();
    expect(normalizeItem(newItem({ genre: 'blues' })).genre).toBe('Blues');
    expect(normalizeItem(newItem({ genre: '  ' }))).not.toHaveProperty('genre');
  });

  it('suggests used genres first, then the presets', () => {
    expect(genreChoices([{ genre: 'Neo soul' }, { genre: 'blues' }, { genre: 'Neo soul' }])).toEqual([
      'Blues',
      'Neo soul',
      ...GENRES.filter((g) => g !== 'Blues'),
    ]);
  });
});
