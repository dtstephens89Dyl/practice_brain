/**
 * CHD-6: chord chart files in the Library's "Import scores". Each file
 * becomes a Learning song with its chart, named from `{title}` (else the
 * file name), with the chart's key and tempo when it gives them.
 */
import { parseChart, toChordPro, viewChart } from "./chart";
import { MAX_TEMPO, MIN_TEMPO } from "./items";
import { KEYS } from "./keys";
import type { NewItem } from "./model";
import { importedName } from "./scoreFiles";

/** Extensions read as charts: ChordPro, and `.txt` as chords over words. */
export const CHART_FILE_EXTENSIONS = [
  "cho",
  "chopro",
  "chordpro",
  "txt",
] as const;

/** For the import picker's accept list. */
export const CHART_IMPORT_ACCEPT = CHART_FILE_EXTENSIONS.map(
  (e) => `.${e}`,
).join(",");

export const CHART_IMPORT_MESSAGES = {
  empty: "That file has no chart in it",
} as const;

/** Whether "Import scores" reads this file as a chord chart. */
export function isChartFile(fileName: string): boolean {
  const dot = fileName.lastIndexOf(".");
  if (dot === -1) return false;
  const ext = fileName.slice(dot + 1).toLowerCase();
  return (CHART_FILE_EXTENSIONS as readonly string[]).includes(ext);
}

/**
 * The song for an imported chart file, or an error when it holds no chart.
 * A `.txt` file goes through `toChordPro`, so chords over words is converted
 * (and a `.txt` that is already ChordPro is kept as it is).
 */
export function importedChartSong(
  text: string,
  fileName: string,
): { item: NewItem } | { error: string } {
  const source = fileName.toLowerCase().endsWith(".txt")
    ? toChordPro(text).trim()
    : text.trim();
  if (source.trim() === "") return { error: CHART_IMPORT_MESSAGES.empty };
  const { meta } = parseChart(source);
  const item: NewItem = {
    name: importedName(meta.title, fileName),
    type: "song",
    status: "learning",
    keys: [],
    tags: [],
    chart: { source },
  };
  if (meta.key !== undefined) {
    // The item's key is the key the song sounds in: the chart's key plus its capo.
    const minor = /^[A-G][#b]?m(?!aj)/.test(meta.key.trim());
    const sounds = viewChart(source, {
      tonality: minor ? "minor" : "major",
    }).soundsKey;
    const key = KEYS.find((k) => k === sounds);
    if (key !== undefined) {
      item.keys = [key];
      item.currentKey = key;
      item.tonality = minor ? "minor" : "major";
    }
  }
  if (
    meta.tempo !== undefined &&
    meta.tempo >= MIN_TEMPO &&
    meta.tempo <= MAX_TEMPO
  )
    item.tempo = Math.round(meta.tempo);
  return { item };
}
