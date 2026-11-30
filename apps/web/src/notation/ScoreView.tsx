import { useEffect, useRef, useState } from 'react';
import { loadAlphaTab, type AlphaTabModule } from './alphatab';
import { plainScoreError } from './scoreError';

type Api = InstanceType<AlphaTabModule['AlphaTabApi']>;

/** Reads a colour token so the score matches the current theme (no raw hex here). */
function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/**
 * Renders alphaTex as standard notation above tab. Shows alphaTab's error in
 * plain words instead of the score when the text can't be read.
 */
export function ScoreView({ tex, label = 'Score' }: { tex: string; label?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Create the alphaTab view once.
  useEffect(() => {
    let live = true;
    void loadAlphaTab().then((alphaTab) => {
      if (!live || host.current === null) return;
      const ink = token('--ink');
      const soft = token('--ink-soft');
      const instance = new alphaTab.AlphaTabApi(host.current, {
        core: { useWorkers: false, fontDirectory: `${import.meta.env.BASE_URL}font/` },
        player: { enablePlayer: false },
        display: {
          staveProfile: alphaTab.StaveProfile.ScoreTab,
          resources: {
            mainGlyphColor: ink,
            secondaryGlyphColor: soft,
            scoreInfoColor: ink,
            staffLineColor: soft,
            barSeparatorColor: soft,
            barNumberColor: soft,
          },
        },
      });
      instance.error.on((e) => setError(plainScoreError(e)));
      instance.renderFinished.on(() => setError(null));
      api.current = instance;
      setReady(true);
    });
    return () => {
      live = false;
      api.current?.destroy();
      api.current = null;
    };
  }, []);

  // Render whenever the text changes.
  useEffect(() => {
    if (!ready || api.current === null) return;
    try {
      api.current.tex(tex);
    } catch (e) {
      // alphaTab normally reports through its error event; this covers a throw.
      void Promise.resolve().then(() => setError(plainScoreError(e)));
    }
  }, [ready, tex]);

  return (
    <div className="score">
      {error !== null && (
        <p className="score__error" role="status">
          {error}
        </p>
      )}
      <div
        ref={host}
        className={`score__surface${error !== null ? ' score__surface--hidden' : ''}`}
        role="img"
        aria-label={label}
      />
    </div>
  );
}
