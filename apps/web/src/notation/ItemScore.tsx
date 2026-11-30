import type { ScoreRef } from '@practice-brain/core';
import { useEffect, useState } from 'react';
import { useServices } from '../app/AppContext';
import { LazyScoreView } from './LazyScoreView';
import type { ScoreSource } from './ScoreView';
import { generatedSource } from './generatedSource';

/** Shows an item's saved score: typed alphaTex, a generated scale, or an attached file loaded from storage. */
export function ItemScore({
  score,
  label,
  onTracks,
}: {
  score: ScoreRef;
  label: string;
  onTracks?: (names: string[]) => void;
}) {
  const { repositories } = useServices();
  const fileId = score.kind === 'file' ? score.fileId : undefined;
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

  if (score.kind === 'file' && loaded?.id === score.fileId && loaded.data === null) {
    return <p className="score__error">That file is no longer stored.</p>;
  }
  if (source === undefined) return null;
  return <LazyScoreView source={source} label={label} onTracks={onTracks} />;
}
