import { useEffect, useRef, useState } from 'react';
import { loadAlphaTab, type AlphaTabModule } from './alphatab';
import { plainScoreError } from './scoreError';

type Api = InstanceType<AlphaTabModule['AlphaTabApi']>;

/** What to render: typed alphaTex, or a file's bytes (Guitar Pro / MusicXML) and a track. */
export type ScoreSource =
  | { kind: 'tex'; tex: string }
  | { kind: 'bytes'; data: Uint8Array; track?: number };

/** Reads a colour token so the score matches the current theme (no raw hex here). */
function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

interface ScoreViewProps {
  source: ScoreSource;
  label?: string;
  /** Called with the track names once a score loads (for the track picker). */
  onTracks?: (names: string[]) => void;
}

/**
 * Renders a score as standard notation above tab. Shows alphaTab's error in
 * plain words instead of the score when it can't be read.
 */
export function ScoreView({ source, label = 'Score', onTracks }: ScoreViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const tracksCallback = useRef(onTracks);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    tracksCallback.current = onTracks;
  });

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
      instance.scoreLoaded.on((score) => tracksCallback.current?.(score.tracks.map((t) => t.name)));
      api.current = instance;
      setReady(true);
    });
    return () => {
      live = false;
      api.current?.destroy();
      api.current = null;
    };
  }, []);

  // Render whenever the source changes.
  const tex = source.kind === 'tex' ? source.tex : undefined;
  const data = source.kind === 'bytes' ? source.data : undefined;
  const track = source.kind === 'bytes' ? (source.track ?? 0) : 0;
  useEffect(() => {
    const instance = api.current;
    if (!ready || instance === null) return;
    try {
      if (tex !== undefined) instance.tex(tex);
      else if (data !== undefined) instance.load(data, [track]);
    } catch (e) {
      // alphaTab normally reports through its error event; this covers a throw.
      void Promise.resolve().then(() => setError(plainScoreError(e)));
    }
  }, [ready, tex, data, track]);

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
