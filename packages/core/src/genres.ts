/**
 * Genre (LIB-9): one optional style per item, stored as typed with the first
 * letter capitalised.
 */
import type { Item } from './model';

export const GENRES: readonly string[] = [
  'Blues',
  'Rock',
  'Jazz',
  'Funk',
  'Country',
  'Metal',
  'Pop',
  'Folk',
  'Classical',
  'Latin',
];

/** Trims and capitalises the first letter; undefined when empty. */
export function cleanGenre(text: string | undefined): string | undefined {
  const t = text?.trim().replace(/\s+/g, ' ') ?? '';
  return t === '' ? undefined : t.charAt(0).toUpperCase() + t.slice(1);
}

/** Suggestions: genres already used (A–Z), then the presets not already listed. */
export function genreChoices(items: readonly Pick<Item, 'genre' | 'deletedAt'>[]): string[] {
  const used: string[] = [];
  for (const i of items) {
    const g = i.deletedAt === undefined ? cleanGenre(i.genre) : undefined;
    if (g !== undefined && !used.some((u) => u.toLowerCase() === g.toLowerCase())) used.push(g);
  }
  used.sort((a, b) => a.localeCompare(b));
  const rest = GENRES.filter((g) => !used.some((u) => u.toLowerCase() === g.toLowerCase()));
  return [...used, ...rest];
}
