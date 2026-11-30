import type { AppServices } from '../app/AppContext';
import { testServices } from './services';

/** Saves a library and an in-progress session over it, in the given order. */
export async function seedSession(
  names: string[],
  overrides: Partial<AppServices> = {},
): Promise<{ services: AppServices; sessionId: string; itemIds: string[] }> {
  const services = testServices(overrides);
  const { items, sessions } = services.repositories;
  const itemIds: string[] = [];
  for (const [i, name] of names.entries()) {
    const item = await items.create({
      name,
      type: 'scale',
      status: i === 0 ? 'known' : 'learning',
      keys: ['A', 'D'],
      currentKey: 'A',
      tempo: 100,
      targetTempo: 120,
      tags: ['alt picking'],
    });
    itemIds.push(item.id);
  }
  const session = await sessions.create({
    mode: 'practice',
    lengthMinutes: 15,
    seed: 1,
    status: 'in-progress',
    startedAt: new Date().toISOString(),
  });
  await sessions.createEntries(
    itemIds.map((itemId, position) => ({
      sessionId: session.id,
      itemId,
      position,
      plannedSeconds: 300,
    })),
  );
  return { services, sessionId: session.id, itemIds };
}
