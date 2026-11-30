import type { ScoreFormat } from './model';

/** Score files larger than this are refused. */
export const SCORE_FILE_MAX_BYTES = 10 * 1024 * 1024;

export const SCORE_FILE_MESSAGES = {
  type: "That file type isn't supported",
  size: 'That file is over 10 MB',
} as const;

const EXTENSIONS: Record<string, ScoreFormat> = {
  gp: 'gp',
  gpx: 'gpx',
  gp5: 'gp5',
  musicxml: 'musicxml',
  xml: 'musicxml',
};

/** The file input's accept list. */
export const SCORE_FILE_ACCEPT = Object.keys(EXTENSIONS)
  .map((e) => `.${e}`)
  .join(',');

/** The format from a file name's extension, if it is one alphaTab can read. */
export function scoreFormat(fileName: string): ScoreFormat | undefined {
  const dot = fileName.lastIndexOf('.');
  if (dot === -1) return undefined;
  return EXTENSIONS[fileName.slice(dot + 1).toLowerCase()];
}

/** Checks a chosen file before it is stored: Guitar Pro or MusicXML, 10 MB at most. */
export function validateScoreFile(file: {
  name: string;
  size: number;
}): { format: ScoreFormat } | { error: string } {
  const format = scoreFormat(file.name);
  if (format === undefined) return { error: SCORE_FILE_MESSAGES.type };
  if (file.size > SCORE_FILE_MAX_BYTES) return { error: SCORE_FILE_MESSAGES.size };
  return { format };
}
