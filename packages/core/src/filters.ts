/**
 * Session filters (GEN-10): build a session around a genre, a technique or a
 * key. Any value within a row matches; every row with a choice must match.
 */
import { sortKeys } from './keys';
import type { Item, SessionFilters } from './model';

/** The values used in the library, for Setup's chip rows. */
export interface FilterChoices {
  genres: string[];
  tags: string[];
  keys: string[];
}

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' });

/** Every genre, tag and key used by a live item, sorted (keys in picker order). */
export function filterChoices(items: readonly Item[]): FilterChoices {
  const live = items.filter((i) => i.deletedAt === undefined);
  const genres = new Set<string>();
  const tags = new Set<string>();
  const keys = new Set<string>();
  for (const i of live) {
    if (i.genre !== undefined) genres.add(i.genre);
    i.tags.forEach((t) => tags.add(t));
    i.keys.forEach((k) => keys.add(k));
  }
  return {
    genres: [...genres].sort(byName),
    tags: [...tags].sort(byName),
    keys: sortKeys([...keys]),
  };
}

/** Whether any filter row has a choice. */
export function hasFilters(filters: SessionFilters | undefined): boolean {
  return (
    (filters?.genres?.length ?? 0) > 0 ||
    (filters?.tags?.length ?? 0) > 0 ||
    (filters?.keys?.length ?? 0) > 0
  );
}

/** Any chosen value within a row; every row that has a choice. */
export function matchesFilters(item: Item, filters: SessionFilters | undefined): boolean {
  const row = (chosen: string[] | undefined, has: (v: string) => boolean) =>
    chosen === undefined || chosen.length === 0 || chosen.some(has);
  return (
    row(filters?.genres, (g) => item.genre === g) &&
    row(filters?.tags, (t) => item.tags.includes(t)) &&
    row(filters?.keys, (k) => item.keys.includes(k))
  );
}

/** With a key filter, the first chosen key the item has; else undefined. */
export function filterKey(item: Item, filters: SessionFilters | undefined): string | undefined {
  return filters?.keys?.find((k) => item.keys.includes(k));
}

/** "Only 3 items match your filters." */
export function filterShortMessage(count: number): string {
  return `Only ${count} item${count === 1 ? '' : 's'} match${count === 1 ? 'es' : ''} your filters.`;
}

/** Drops empty rows, so a session without choices stores no `filters`. */
export function cleanFilters(filters: SessionFilters | undefined): SessionFilters | undefined {
  if (!hasFilters(filters)) return undefined;
  const out: SessionFilters = {};
  if (filters?.genres?.length) out.genres = [...filters.genres];
  if (filters?.tags?.length) out.tags = [...filters.tags];
  if (filters?.keys?.length) out.keys = [...filters.keys];
  return out;
}
