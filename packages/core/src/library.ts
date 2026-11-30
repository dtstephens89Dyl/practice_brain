/**
 * Browsing the library: filter, search and sort (LIB-5).
 */
import type { Item } from './model';
import { isDue, overdueRatio } from './review';

export type LibraryFilter = 'all' | 'known' | 'learning' | 'due';
export type LibrarySort = 'due' | 'name';

export interface BrowseOptions {
  filter?: LibraryFilter;
  /** Matches the name or any tag, ignoring case. */
  query?: string;
  /** Default: most overdue first (GEN-8). */
  sort?: LibrarySort;
}

export function browseLibrary(
  items: readonly Item[],
  options: BrowseOptions,
  now: Date,
): Item[] {
  const { filter = 'all', query = '', sort = 'due' } = options;
  const q = query.trim().toLowerCase();
  const byName = (a: Item, b: Item) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });

  return items
    .filter((i) => i.deletedAt === undefined)
    .filter((i) => {
      if (filter === 'known' || filter === 'learning') return i.status === filter;
      if (filter === 'due') return isDue(i, now);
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
        : overdueRatio(b, now) - overdueRatio(a, now) || byName(a, b),
    );
}
