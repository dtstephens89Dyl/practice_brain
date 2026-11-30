import { useEffect } from 'react';

interface Sentinel {
  release(): Promise<void>;
}
interface WakeLockApi {
  request(type: 'screen'): Promise<Sentinel>;
}

function wakeLockApi(): WakeLockApi | undefined {
  return (navigator as Navigator & { wakeLock?: WakeLockApi }).wakeLock;
}

/**
 * Holds a screen wake lock while `active`, so the laptop doesn't sleep
 * mid-scale. The browser drops the lock when the tab is hidden, so it is
 * asked for again when the tab comes back. Does nothing where unsupported.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    const api = wakeLockApi();
    if (!active || api === undefined) return;
    let sentinel: Sentinel | undefined;
    let live = true;

    const acquire = () => {
      api.request('screen').then(
        (s) => {
          if (live) sentinel = s;
          else void s.release();
        },
        () => {
          // Refused (battery saver, hidden tab): carry on without it.
        },
      );
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') acquire();
    };

    acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onVisible);
      void sentinel?.release();
    };
  }, [active]);
}
