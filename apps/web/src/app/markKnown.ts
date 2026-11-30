import { cleanSpotPatch, statusPatch, type Item, type Repositories } from '@practice-brain/core';

/**
 * Marks an item Known. For a problem spot, its parent's next session also
 * says "Spot clean: bars 9–12" once (NOT-8).
 */
export async function markItemKnown(repositories: Repositories, item: Item, now: Date) {
  await repositories.items.update(item.id, statusPatch(item, 'known', now));
  if (item.parentId === undefined || item.bars === undefined || item.status === 'known') return;
  const parent = await repositories.items.get(item.parentId);
  if (parent === undefined) return;
  const patch = cleanSpotPatch(parent, item);
  if (Object.keys(patch).length > 0) await repositories.items.update(parent.id, patch);
}
