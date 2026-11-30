import { orderBars, playbackSpeed, type SpotBars } from '@practice-brain/core';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { loadAlphaTab, type AlphaTabModule } from './alphatab';
import { plainScoreError } from './scoreError';
import { readZoom, stepZoom, writeZoom, type ScoreZoom } from './zoom';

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
  /**
   * Offers Play / Stop. Playback runs at `tempo` (the item's current tempo);
   * when `allowed` turns false, playback stops and Play is disabled.
   */
  playback?: { tempo?: number; allowed?: boolean };
  /** Extra keys for the controls row, before Play (the session's Score toggle). */
  controls?: ReactNode;
  /**
   * NOT-6: called with the bars dragged across (or the one bar clicked).
   * Fixed when alphaTab is created: pass it from the first render.
   */
  onBars?: (bars: SpotBars) => void;
  /** Called with the number of bars once a score loads. */
  onBarCount?: (count: number) => void;
  /**
   * NOT-7: a problem spot's bars. Only these are drawn, and Play loops them.
   * Fixed when alphaTab is created.
   */
  bars?: SpotBars;
}

/**
 * Renders a score as standard notation above tab. Shows alphaTab's error in
 * plain words instead of the score when it can't be read.
 */
export function ScoreView({
  source,
  label = 'Score',
  onTracks,
  playback,
  controls,
  onBars,
  onBarCount,
  bars,
}: ScoreViewProps) {
  const host = useRef<HTMLDivElement>(null);
  /** The score's own scroll area (NOT-9): long scores scroll here, never the page. */
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<ScoreZoom>(readZoom);
  /** The zoom alphaTab was created with, so the first render isn't repeated. */
  const createdZoom = useRef(zoom);
  const api = useRef<Api | null>(null);
  const tracksCallback = useRef(onTracks);
  /** Whether this view has a player; fixed when alphaTab is created. */
  const playable = useRef(playback !== undefined);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playerReady, setPlayerReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  /** The loaded score's own tempo, which playback speed is measured against. */
  const [scoreTempo, setScoreTempo] = useState<number>();

  const barsCallback = useRef(onBars);
  const barCountCallback = useRef(onBarCount);
  /** Whether bars can be picked by dragging; fixed when alphaTab is created. */
  const selectable = useRef(onBars !== undefined);
  const spotBars = useRef(bars);

  useEffect(() => {
    tracksCallback.current = onTracks;
    barsCallback.current = onBars;
    barCountCallback.current = onBarCount;
  });

  // Create the alphaTab view once.
  useEffect(() => {
    let live = true;
    void loadAlphaTab().then((alphaTab) => {
      if (!live || host.current === null || viewport.current === null) return;
      const ink = token('--ink');
      const soft = token('--ink-soft');
      const instance = new alphaTab.AlphaTabApi(host.current, {
        core: {
          useWorkers: false,
          fontDirectory: `${import.meta.env.BASE_URL}font/`,
          // Scores here are short: draw them whole, even when partly off screen.
          enableLazyLoading: false,
        },
        player: playable.current
          ? {
              playerMode: 'EnabledSynthesizer',
              soundFont: `${import.meta.env.BASE_URL}soundfont/sonivox.sf3`,
              enableCursor: true,
              // The score's own area follows the cursor; the page never scrolls.
              scrollMode: 'Continuous',
              scrollElement: viewport.current,
            }
          : { playerMode: 'Disabled' },
        display: {
          staveProfile: alphaTab.StaveProfile.ScoreTab,
          scale: createdZoom.current / 100,
          // NOT-7: a spot draws only its own bars.
          ...(spotBars.current === undefined
            ? {}
            : {
                startBar: spotBars.current.start,
                barCount: spotBars.current.end - spotBars.current.start + 1,
              }),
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
      instance.scoreLoaded.on((score) => {
        setScoreTempo(score.tempo);
        tracksCallback.current?.(score.tracks.map((t) => t.name));
        barCountCallback.current?.(score.masterBars.length);
        // NOT-7: Play loops the spot's bars until stopped or logged.
        const spot = spotBars.current;
        if (spot !== undefined && playable.current) {
          const first = score.masterBars[spot.start - 1];
          const last = score.masterBars[Math.min(spot.end, score.masterBars.length) - 1];
          if (first !== undefined && last !== undefined) {
            instance.playbackRange = {
              startTick: first.start,
              endTick: last.start + last.calculateDuration(),
            };
            instance.isLooping = true;
          }
        }
      });
      if (selectable.current) {
        // Bar numbers are 1-based; a drag from bar 12 back to 9 is bars 9–12.
        const barOf = (beat: { voice: { bar: { index: number } } }) => beat.voice.bar.index + 1;
        let from: number | undefined;
        let last: number | undefined;
        instance.beatMouseDown.on((beat) => {
          from = barOf(beat);
          last = from;
        });
        instance.beatMouseMove.on((beat) => {
          last = barOf(beat);
        });
        instance.beatMouseUp.on((beat) => {
          const to = beat === null ? last : barOf(beat);
          if (from !== undefined && to !== undefined) barsCallback.current?.(orderBars(from, to));
          from = undefined;
        });
      }
      if (playable.current) {
        const playingState = alphaTab.synth.PlayerState.Playing;
        instance.playerReady.on(() => setPlayerReady(true));
        instance.playerStateChanged.on((e) => setPlaying(e.state === playingState));
      }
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
    // A new score never carries on playing the old one.
    if (playable.current) instance.stop();
  }, [ready, tex, data, track]);

  // Playback follows the item's tempo, including nudges while it plays.
  const tempo = playback?.tempo;
  useEffect(() => {
    const instance = api.current;
    if (!ready || instance === null || !playable.current) return;
    instance.playbackSpeed = playbackSpeed(tempo, scoreTempo);
  }, [ready, tempo, scoreTempo]);

  // Stops when playback is no longer allowed (e.g. the session item was logged).
  const allowed = playback?.allowed ?? true;
  useEffect(() => {
    if (!allowed && playable.current) api.current?.stop();
  }, [allowed]);

  // Zooming redraws the score at the new scale, still fitted to the width.
  useEffect(() => {
    const instance = api.current;
    if (!ready || instance === null || zoom === createdZoom.current) return;
    createdZoom.current = zoom;
    instance.settings.display.scale = zoom / 100;
    instance.updateSettings();
    instance.render();
  }, [ready, zoom]);

  function changeZoom(direction: 1 | -1) {
    const next = stepZoom(zoom, direction);
    setZoom(next);
    writeZoom(next);
  }

  function togglePlay() {
    const instance = api.current;
    if (instance === null) return;
    if (playing) instance.stop();
    else if (allowed) instance.play();
  }

  return (
    <div className="score">
      <div className="score__controls">
        {controls}
        {playback !== undefined && (
          <button
            type="button"
            className="key key--quiet score__play"
            aria-pressed={playing}
            disabled={!playerReady || error !== null || (!allowed && !playing)}
            onClick={togglePlay}
          >
            {playing ? 'Stop' : 'Play'}
          </button>
        )}
        {playback !== undefined && tempo !== undefined && (
          <span className="score__tempo">{tempo} bpm</span>
        )}
        <span className="score__zoom">
          <button
            type="button"
            className="key key--quiet"
            aria-label="Zoom out"
            disabled={zoom === stepZoom(zoom, -1)}
            onClick={() => changeZoom(-1)}
          >
            −
          </button>
          <span className="score__zoom-level" aria-live="polite">
            {zoom}%
          </span>
          <button
            type="button"
            className="key key--quiet"
            aria-label="Zoom in"
            disabled={zoom === stepZoom(zoom, 1)}
            onClick={() => changeZoom(1)}
          >
            +
          </button>
        </span>
      </div>
      {error !== null && (
        <p className="score__error" role="status">
          {error}
        </p>
      )}
      <div ref={viewport} className="score__viewport" data-testid="score-viewport">
        <div
          ref={host}
          className={`score__surface${error !== null ? ' score__surface--hidden' : ''}`}
          role="img"
          aria-label={label}
        />
      </div>
    </div>
  );
}
