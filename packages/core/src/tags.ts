/**
 * Technique tags (LIB-8): a preset list ready to tap, plus the player's own.
 * Tags are stored lowercase and trimmed, with no duplicates.
 */
import type { Item } from './model';

export const TECHNIQUE_TAGS: readonly string[] = [
  'alternate picking',
  'economy picking',
  'hybrid picking',
  'sweep picking',
  'legato',
  'tapping',
  'bends',
  'vibrato',
  'slides',
  'string skipping',
  'arpeggios',
  'chords',
  'rhythm',
  'fingerstyle',
];

/** Lowercases and trims each tag, drops empty ones and repeats, keeps the order. */
export function cleanTags(tags: readonly string[]): string[] {
  const out: string[] = [];
  for (const t of tags.map((s) => s.trim().replace(/\s+/g, ' ').toLowerCase()))
    if (t !== '' && !out.includes(t)) out.push(t);
  return out;
}

/** Tags offered as chips: the presets, then tags used on any item (A–Z). */
export function tagChoices(items: readonly Pick<Item, 'tags' | 'deletedAt'>[]): string[] {
  const own = cleanTags(items.filter((i) => i.deletedAt === undefined).flatMap((i) => i.tags))
    .filter((t) => !TECHNIQUE_TAGS.includes(t))
    .sort((a, b) => a.localeCompare(b));
  return [...TECHNIQUE_TAGS, ...own];
}
