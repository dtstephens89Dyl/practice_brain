import { MAX_TEMPO, MIN_TEMPO } from "./items";
import type { NewItem, ScoreFormat } from "./model";

/** Score files larger than this are refused. */
export const SCORE_FILE_MAX_BYTES = 10 * 1024 * 1024;

export const SCORE_FILE_MESSAGES = {
  type: "That file type isn't supported",
  size: "That file is over 10 MB",
  unreadable: "That file couldn't be read",
} as const;

const EXTENSIONS: Record<string, ScoreFormat> = {
  gp: "gp",
  gpx: "gpx",
  gp3: "gp3",
  gp4: "gp4",
  gp5: "gp5",
  musicxml: "musicxml",
  xml: "musicxml",
  mxl: "mxl",
};

/** MIME types for compressed MusicXML, for pickers that match on type rather than extension. */
const MIME_TYPES = [
  "application/vnd.recordare.musicxml",
  "application/vnd.recordare.musicxml+xml",
];

/** The file input's accept list: every extension alphaTab reads, then the MusicXML MIME types. */
export const SCORE_FILE_ACCEPT = [
  ...Object.keys(EXTENSIONS).map((e) => `.${e}`),
  ...MIME_TYPES,
].join(",");

/** The format from a file name's extension, if it is one alphaTab can read. */
export function scoreFormat(fileName: string): ScoreFormat | undefined {
  const dot = fileName.lastIndexOf(".");
  if (dot === -1) return undefined;
  return EXTENSIONS[fileName.slice(dot + 1).toLowerCase()];
}

/** Checks a chosen file before it is stored: Guitar Pro or MusicXML (plain or .mxl), 10 MB at most. */
export function validateScoreFile(file: {
  name: string;
  size: number;
}): { format: ScoreFormat } | { error: string } {
  const format = scoreFormat(file.name);
  if (format === undefined) return { error: SCORE_FILE_MESSAGES.type };
  if (file.size > SCORE_FILE_MAX_BYTES)
    return { error: SCORE_FILE_MESSAGES.size };
  return { format };
}

/** The item name for an imported score: its title, else the file name without its extension. */
export function importedName(
  title: string | undefined,
  fileName: string,
): string {
  const t = title?.trim() ?? "";
  if (t !== "") return t;
  const dot = fileName.lastIndexOf(".");
  return dot > 0 ? fileName.slice(0, dot) : fileName;
}

/** A Learning song for an imported score (NOT-5). The caller links the stored file. */
export function importedSong(
  info: { title?: string; tempo?: number },
  fileName: string,
): NewItem {
  const tempo =
    info.tempo !== undefined &&
    info.tempo >= MIN_TEMPO &&
    info.tempo <= MAX_TEMPO
      ? Math.round(info.tempo)
      : undefined;
  return {
    name: importedName(info.title, fileName),
    type: "song",
    status: "learning",
    keys: [],
    tags: [],
    ...(tempo === undefined ? {} : { tempo }),
  };
}

export interface SkippedFile {
  fileName: string;
  reason: string;
}

/** "Imported 4 songs. Skipped 1: notes.pdf (That file type isn't supported)." */
export function importSummary(
  imported: number,
  skipped: readonly SkippedFile[],
): string {
  const done = `Imported ${imported} ${imported === 1 ? "song" : "songs"}.`;
  if (skipped.length === 0) return done;
  const list = skipped.map((s) => `${s.fileName} (${s.reason})`).join(", ");
  return `${done} Skipped ${skipped.length}: ${list}.`;
}
