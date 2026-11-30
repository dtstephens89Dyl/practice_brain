import type { Item, Session, SessionEntry } from '@practice-brain/core';
import { useEffect, useState } from 'react';
import { useServices } from '../app/AppContext';

/**
 * Stand-in for the session screen until SES-1: shows the saved session in
 * its Ready state with the first item.
 */
export function SessionPlaceholder({ sessionId }: { sessionId: string }) {
  const { repositories } = useServices();
  const [data, setData] = useState<{ session?: Session; entries: SessionEntry[]; first?: Item }>();

  useEffect(() => {
    let live = true;
    void (async () => {
      const session = await repositories.sessions.get(sessionId);
      const entries = await repositories.sessions.listEntries(sessionId);
      const first = entries[0] && (await repositories.items.get(entries[0].itemId));
      if (live) setData({ session, entries, first: first || undefined });
    })();
    return () => {
      live = false;
    };
  }, [repositories, sessionId]);

  if (data === undefined) return null;
  return (
    <main className="page" aria-label="Session">
      <p className="label">Ready · Item 1 of {data.entries.length}</p>
      <h1>{data.first?.name}</h1>
    </main>
  );
}
