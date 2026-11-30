import { formatKey, type Item, type ItemType } from '@practice-brain/core';

export const TYPE_LABELS: Record<ItemType, string> = {
  scale: 'Scale',
  song: 'Song',
  lick: 'Lick',
  exercise: 'Exercise',
};

/** The key to show for an item, with ♯ and ♭; undefined when it has none. */
export function keyLabel(item: Pick<Item, 'currentKey'>, key = item.currentKey): string | undefined {
  return key === undefined ? undefined : formatKey(key);
}

/** The small line under a library row's name: type, then key. */
export function itemMeta(item: Pick<Item, 'type' | 'currentKey'>): string {
  return [TYPE_LABELS[item.type], keyLabel(item)].filter((s) => s !== undefined).join(' · ');
}
