import { useEffect, useSyncExternalStore } from 'react';

/**
 * App updates (FND-4). The service worker reports a new version; it is applied
 * (which reloads the page) only when the app is somewhere safe, never during a
 * session. Kept free of the PWA virtual module so tests can import it.
 */
type Updater = (reloadPage?: boolean) => Promise<void>;

let updater: Updater | undefined;
let ready = false;
const listeners = new Set<() => void>();

export function setUpdater(update: Updater) {
  updater = update;
}

/** Called by the service worker registration when a new version is waiting. */
export function markUpdateReady() {
  ready = true;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Applies a waiting update as soon as `safe` is true (Home, no session open). */
export function useApplyUpdateWhen(safe: boolean) {
  const waiting = useSyncExternalStore(
    subscribe,
    () => ready,
    () => false,
  );
  useEffect(() => {
    if (safe && waiting && updater !== undefined) void updater(true);
  }, [safe, waiting]);
}

/** For tests. */
export function resetUpdates() {
  updater = undefined;
  ready = false;
}
