import { formatKey, type Item, type ItemType, type Tonality } from '@practice-brain/core';

export const TYPE_LABELS: Record<ItemType, string> = {
  scale: 'Scale',
  song: 'Song',
  lick: 'Lick',
  exercise: 'Exercise',
};

export const TONALITY_LABELS: Record<Tonality, string> = { major: 'Major', minor: 'Minor' };

/**
 * The key to show for an item, with ♯ and ♭, and a song's tonality after it
 * ("E minor", "E♭ major"). Undefined when it has no key.
 */
export function keyLabel(
  item: Pick<Item, 'currentKey'> & Partial<Pick<Item, 'tonality'>>,
  key = item.currentKey,
): string | undefined {
  if (key === undefined) return undefined;
  return item.tonality === undefined ? formatKey(key) : `${formatKey(key)} ${item.tonality}`;
}

/** The small line under a library row's name: type, genre, then key. */
export function itemMeta(item: Pick<Item, 'type' | 'currentKey' | 'tonality' | 'genre'>): string {
  return [TYPE_LABELS[item.type], item.genre, keyLabel(item)]
    .filter((s) => s !== undefined && s !== '')
    .join(' · ');
}
