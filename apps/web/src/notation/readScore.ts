import { loadAlphaTab } from './alphatab';

export interface ScoreInfo {
  title?: string;
  /** The score's opening tempo in bpm. */
  tempo?: number;
}

/** Reads a score file's title and tempo without drawing it. Throws when the file can't be read. */
export async function readScoreInfo(data: Uint8Array): Promise<ScoreInfo> {
  const alphaTab = await loadAlphaTab();
  const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(data);
  const title = score.title.trim();
  return {
    ...(title === '' ? {} : { title }),
    ...(Number.isFinite(score.tempo) && score.tempo > 0 ? { tempo: Math.round(score.tempo) } : {}),
  };
}
