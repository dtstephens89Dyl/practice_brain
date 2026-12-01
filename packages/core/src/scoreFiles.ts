import { MAX_TEMPO, MIN_TEMPO } from "./items";
import type { NewItem, ScoreFileFormat, ScoreFormat } from "./model";

/** Score files larger than this are refused. */
export const SCORE_FILE_MAX_BYTES = 10 * 1024 * 1024;

export const SCORE_FILE_MESSAGES = {
  type: "That file type isn't supported",
  size: "That file is over 10 MB",
  unreadable: "That file couldn't be read",
  /** NOT-10: a .pdf that pdf.js can't open. */
  pdf: "That PDF couldn't be opened",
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

/** The import picker's accept list (NOT-5): every extension alphaTab reads, then the MusicXML MIME types. */
export const SCORE_IMPORT_ACCEPT = [
  ...Object.keys(EXTENSIONS).map((e) => `.${e}`),
  ...MIME_TYPES,
].join(",");

/** The Score tab's accept list: what alphaTab reads, plus PDF (NOT-10). */
export const SCORE_FILE_ACCEPT = `${SCORE_IMPORT_ACCEPT},.pdf,application/pdf`;

/** The format from a file name's extension, if it is one alphaTab can read. */
export function scoreFormat(fileName: string): ScoreFormat | undefined {
  const dot = fileName.lastIndexOf(".");
  if (dot === -1) return undefined;
  return EXTENSIONS[fileName.slice(dot + 1).toLowerCase()];
}

/** The format of a file the Score tab takes: one alphaTab reads, or a PDF (NOT-10). */
export function scoreFileFormat(fileName: string): ScoreFileFormat | undefined {
  if (fileName.toLowerCase().endsWith(".pdf")) return "pdf";
  return scoreFormat(fileName);
}

/**
 * Checks a file chosen on the Score tab before it is stored: Guitar Pro,
 * MusicXML (plain or .mxl) or PDF, 10 MB at most.
 */
export function validateScoreFile(file: {
  name: string;
  size: number;
}): { format: ScoreFileFormat } | { error: string } {
  const format = scoreFileFormat(file.name);
  if (format === undefined) return { error: SCORE_FILE_MESSAGES.type };
  if (file.size > SCORE_FILE_MAX_BYTES)
    return { error: SCORE_FILE_MESSAGES.size };
  return { format };
}

/** Checks a file for "Import scores" (NOT-5), which still skips PDFs. */
export function validateImportFile(file: {
  name: string;
  size: number;
}): { format: ScoreFormat } | { error: string } {
  const checked = validateScoreFile(file);
  if ("error" in checked) return checked;
  if (checked.format === "pdf") return { error: SCORE_FILE_MESSAGES.type };
  return { format: checked.format };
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
