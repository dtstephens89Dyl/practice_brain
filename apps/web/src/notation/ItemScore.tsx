import type { ScoreRef } from '@practice-brain/core';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { useServices } from '../app/AppContext';
import { LazyScoreView } from './LazyScoreView';
import { PdfView } from './PdfView';
import { SheetControls, type SheetFocus } from './SheetControls';
import type { ScoreSource } from './ScoreView';
import { generatedSource } from './generatedSource';

/**
 * Shows an item's saved score: typed alphaTex, a generated scale, or an
 * attached file loaded from storage (Guitar Pro / MusicXML through alphaTab,
 * or a PDF's pages, NOT-10). A PDF ignores playback, bars and tracks.
 */
export function ItemScore({
  score,
  label,
  onTracks,
  playback,
  controls,
  onBars,
  onBarCount,
  bars,
  focus,
}: {
  score: ScoreRef;
  label: string;
  onTracks?: (names: string[]) => void;
  playback?: ComponentProps<typeof LazyScoreView>['playback'];
  controls?: ReactNode;
  onBars?: ComponentProps<typeof LazyScoreView>['onBars'];
  onBarCount?: (count: number) => void;
  /** NOT-7: show and loop only a spot's bars. */
  bars?: ComponentProps<typeof LazyScoreView>['bars'];
  /** NOT-12: Focus's zoom, and the bar the controls move into. */
  focus?: SheetFocus;
}) {
  const { repositories } = useServices();
  const stored = score.kind === 'file' || score.kind === 'pdf';
  const fileId = stored ? score.fileId : undefined;
  const [loaded, setLoaded] = useState<{ id: string; data: Uint8Array | null }>();

  useEffect(() => {
    if (fileId === undefined) return;
    let live = true;
    void repositories.scoreFiles.get(fileId).then((f) => {
      if (live) setLoaded({ id: fileId, data: f?.data ?? null });
    });
    return () => {
      live = false;
    };
  }, [repositories, fileId]);

  let source: ScoreSource | undefined;
  if (score.kind === 'alphatex') source = { kind: 'tex', tex: score.source };
  else if (score.kind === 'generated-scale') source = generatedSource(score);
  else if (score.kind === 'file' && loaded?.id === score.fileId && loaded.data !== null)
    source = { kind: 'bytes', data: loaded.data, track: score.track };

  const controlsRow =
    controls === undefined ? null : <SheetControls focus={focus}>{controls}</SheetControls>;
  if (stored && loaded?.id === score.fileId && loaded.data === null) {
    return (
      <div className="score">
        {controlsRow}
        <p className="score__error">That file is no longer stored.</p>
      </div>
    );
  }
  if (score.kind === 'pdf') {
    if (loaded?.id !== score.fileId || loaded.data === null)
      return <div className="score">{controlsRow}</div>;
    return <PdfView data={loaded.data} label={label} controls={controls} focus={focus} />;
  }
  if (source === undefined) return <div className="score">{controlsRow}</div>;
  return (
    <LazyScoreView
      source={source}
      label={label}
      onTracks={onTracks}
      playback={playback}
      controls={controls}
      onBars={onBars}
      onBarCount={onBarCount}
      bars={bars}
      focus={focus}
    />
  );
}
