import { describe, expect, it } from 'vitest';
import { TECHNIQUE_TAGS, cleanTags, normalizeItem, tagChoices } from '../src/index';
import { newItem } from './fixtures';

describe('technique tags', () => {
  it('tags are stored lowercase without duplicates', () => {
    expect(cleanTags(['  Legato', 'legato', 'Sweep  Picking', '', 'BENDS '])).toEqual([
      'legato',
      'sweep picking',
      'bends',
    ]);
    expect(normalizeItem(newItem({ tags: ['Tapping', 'tapping '] })).tags).toEqual(['tapping']);
  });

  it('offers the presets, then tags used on any item', () => {
    expect(TECHNIQUE_TAGS).toHaveLength(14);
    const items = [
      { tags: ['Travis picking', 'legato'] },
      { tags: ['double stops'] },
      { tags: ['ghost'], deletedAt: '2026-11-01T00:00:00.000Z' },
    ];
    expect(tagChoices(items)).toEqual([...TECHNIQUE_TAGS, 'double stops', 'travis picking']);
  });
});
