/**
 * Browsing the library: filter, search and sort (LIB-5).
 */
import type { Item } from './model';
import { isStale, stalenessDays } from './staleness';

export type LibraryFilter = 'all' | 'known' | 'learning' | 'stale';
export type LibrarySort = 'stale' | 'name';

export interface BrowseOptions {
  filter?: LibraryFilter;
  /** Matches the name or any tag, ignoring case. */
  query?: string;
  /** Default: most stale first. */
  sort?: LibrarySort;
}

export function browseLibrary(
  items: readonly Item[],
  options: BrowseOptions,
  now: Date,
): Item[] {
  const { filter = 'all', query = '', sort = 'stale' } = options;
  const q = query.trim().toLowerCase();
  const byName = (a: Item, b: Item) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });

  return items
    .filter((i) => i.deletedAt === undefined)
    .filter((i) => {
      if (filter === 'known' || filter === 'learning') return i.status === filter;
      if (filter === 'stale') return isStale(i, now);
      return true;
    })
    .filter(
      (i) =>
        q === '' ||
        i.name.toLowerCase().includes(q) ||
        i.tags.some((t) => t.toLowerCase().includes(q)),
    )
    .sort((a, b) =>
      sort === 'name'
        ? byName(a, b)
        : stalenessDays(b, now) - stalenessDays(a, now) || byName(a, b),
    );
}
