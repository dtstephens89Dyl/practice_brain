/**
 * Chord charts (CHD-1): ChordPro text stored on an item, and the converter for
 * the chords-over-words layout most chord sites use. Pure: no DOM, no clock.
 *
 * Supported directives: title (t), artist, key, capo, tempo, duration,
 * comment (c), start_of_verse / end_of_verse (sov / eov), start_of_chorus /
 * end_of_chorus (soc / eoc), start_of_bridge / end_of_bridge (sob / eob) and
 * chorus. Any other directive is kept in the text and ignored.
 */

/** What a chart line is made of: a chord (if any) and the words that follow it. */
export interface ChartSegment {
  chord?: string;
  text: string;
}

export type ChartLine =
  | { kind: "lyrics"; segments: ChartSegment[] }
  | { kind: "comment"; text: string }
  /**
   * `{chorus}`: the chorus is named again with its chords, not its words
   * (CHD-2). `chords` are the last chorus's chords in order; empty if none came before.
   */
  | { kind: "chorus-ref"; label: string; chords: string[] }
  | { kind: "blank" };

export type ChartSectionKind = "verse" | "chorus" | "bridge" | "plain";

export interface ChartSection {
  kind: ChartSectionKind;
  /** "Verse 1", "Chorus"; plain sections have none. */
  label?: string;
  lines: ChartLine[];
}

export interface ChartMeta {
  title?: string;
  artist?: string;
  key?: string;
  capo?: number;
  tempo?: number;
  durationSeconds?: number;
}

/** A line the parser couldn't read. `line` is 1-based. */
export interface ChartError {
  line: number;
  message: string;
}

export interface ParsedChart {
  meta: ChartMeta;
  sections: ChartSection[];
  /** Directive names the app doesn't use; kept in the text, ignored here. */
  unknownDirectives: string[];
  errors: ChartError[];
}

export const CHART_MESSAGES = {
  chordBracket: "A chord is missing its ].",
  directiveBrace: "A directive is missing its }.",
  endWithoutStart: (name: string) => `{${name}} without a start.`,
} as const;

/** "Line 12: A chord is missing its ]." */
export const chartErrorText = (error: ChartError): string =>
  `Line ${error.line}: ${error.message}`;

const CHORD =
  /^[A-G][#b]?(?:maj|min|m|M|dim|aug|sus|add|\+|°|ø)?\d*(?:(?:maj|sus|add|dim|aug|b|#|\+|-)\d+)*(?:\/[A-G][#b]?)?$/;
/** Tokens a chord line may hold besides chords: bar lines, repeats, "no chord". */
const CHORD_LINE_EXTRA =
  /^(?:\||\|\||-+|\/|%|N\.?C\.?|\(?x\d+\)?|\(?\d+x\)?)$/i;

/** Whether `text` is one chord symbol: "Am", "F#m7b5", "G/B". */
export const isChord = (text: string): boolean => CHORD.test(text);

/** Whether a line holds only chords (and bar lines or repeats), with at least one chord. */
export function isChordLine(line: string): boolean {
  const tokens = line
    .trim()
    .split(/\s+/)
    .filter((t) => t !== "");
  return (
    tokens.some(isChord) &&
    tokens.every((t) => isChord(t) || CHORD_LINE_EXTRA.test(t))
  );
}

/** Whether text is already ChordPro: a directive line or an inline [Chord]. */
export function isChordPro(text: string): boolean {
  if (/^\s*\{[A-Za-z_]+(?:[:\s}]|$)/m.test(text)) return true;
  for (const m of text.matchAll(/\[([^\]\s]+)\]/g))
    if (isChord(m[1] ?? "")) return true;
  return false;
}

const normalise = (text: string) => text.replace(/\r\n?/g, "\n");

/** Pasted text as ChordPro: ChordPro is kept, chords over words is converted. */
export function toChordPro(text: string): string {
  const clean = normalise(text);
  return isChordPro(clean) ? clean : fromChordsOverWords(clean);
}

type Label = { kind: Exclude<ChartSectionKind, "plain">; label: string };

function readLabel(line: string): Label | undefined {
  const m = /^\s*\[([^\]]+)\]\s*$/.exec(line);
  const label = m?.[1]?.trim();
  if (label === undefined || label === "" || isChord(label)) return undefined;
  if (/chorus/i.test(label) && !/pre/i.test(label))
    return { kind: "chorus", label };
  if (/^bridge/i.test(label)) return { kind: "bridge", label };
  return { kind: "verse", label };
}

/** Chord tokens of a chord line with their columns. */
function chordsAt(line: string): { chord: string; col: number }[] {
  return [...line.matchAll(/\S+/g)]
    .filter((m) => isChord(m[0]))
    .map((m) => ({ chord: m[0], col: m.index ?? 0 }));
}

/** A chord line laid over the words under it: each chord before the letter it sat above. */
function mergeLine(chordLine: string, words: string): string {
  let out = "";
  let from = 0;
  let past = false;
  for (const { chord, col } of chordsAt(chordLine)) {
    if (col <= words.length) {
      out += words.slice(from, col) + `[${chord}]`;
      from = col;
    } else {
      if (from < words.length) {
        out += words.slice(from);
        from = words.length;
      }
      out += (past || col > words.length ? " " : "") + `[${chord}]`;
      past = true;
    }
  }
  return out + words.slice(from);
}

/** A chord-only line in ChordPro: every chord bracketed where it stands. */
const bracketChords = (line: string) =>
  line.trimEnd().replace(/\S+/g, (t) => (isChord(t) ? `[${t}]` : t));

/**
 * Converts the chords-over-words layout to ChordPro: a chord line followed by
 * a line of words becomes one line with inline chords; `[Verse]`-style labels
 * become sections; "Capo 2" and "Key: G" lines become directives.
 */
export function fromChordsOverWords(text: string): string {
  const lines = normalise(text).split("\n");
  const out: string[] = [];
  let open: Label["kind"] | undefined;
  const close = () => {
    if (open !== undefined) out.push(`{end_of_${open}}`);
    open = undefined;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const label = readLabel(line);
    if (label !== undefined) {
      close();
      out.push(`{start_of_${label.kind}: ${label.label}}`);
      open = label.kind;
      continue;
    }
    const capo = /^\s*capo\s*(?:on\s*)?:?\s*(\d+)/i.exec(line);
    if (capo !== null) {
      out.push(`{capo: ${Number(capo[1])}}`);
      continue;
    }
    const key = /^\s*key\s*:\s*([A-G][#b]?m?)\s*$/i.exec(line);
    if (key !== null) {
      out.push(`{key: ${key[1]}}`);
      continue;
    }
    if (isChordLine(line)) {
      const next = lines[i + 1];
      if (
        next !== undefined &&
        next.trim() !== "" &&
        !isChordLine(next) &&
        readLabel(next) === undefined
      ) {
        out.push(mergeLine(line, next.trimEnd()));
        i++;
      } else {
        out.push(bracketChords(line));
      }
      continue;
    }
    out.push(line.trimEnd());
  }
  close();
  return out.join("\n");
}

const DIRECTIVE_ALIASES: Record<string, string> = {
  t: "title",
  c: "comment",
  sov: "start_of_verse",
  eov: "end_of_verse",
  soc: "start_of_chorus",
  eoc: "end_of_chorus",
  sob: "start_of_bridge",
  eob: "end_of_bridge",
};
const SECTION_LABELS = {
  verse: "Verse",
  chorus: "Chorus",
  bridge: "Bridge",
} as const;

/** A song length as "3:30" or plain seconds ("210"); undefined if it isn't one. */
export function parseDuration(value: string): number | undefined {
  const m = /^(?:(\d+):)?(\d+)$/.exec(value.trim());
  if (m === null) return undefined;
  if (m[1] !== undefined && Number(m[2]) > 59) return undefined;
  const seconds = Number(m[1] ?? 0) * 60 + Number(m[2]);
  return seconds > 0 ? seconds : undefined;
}

/** Seconds as "3:30". */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function readWhole(
  value: string,
  min: number,
  max: number,
): number | undefined {
  const n = /^\d+$/.test(value.trim()) ? Number(value) : NaN;
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
}

/** A line of words with inline chords, split into segments. */
function readLyrics(line: string): {
  segments: ChartSegment[];
  error?: string;
} {
  const segments: ChartSegment[] = [];
  const first = line.indexOf("[");
  const lead = first === -1 ? line : line.slice(0, first);
  if (lead !== "") segments.push({ text: lead });
  if (first === -1) return { segments };
  let rest = line.slice(first);
  while (rest.startsWith("[")) {
    const close = rest.indexOf("]");
    if (close === -1) {
      segments.push({ text: rest });
      return { segments, error: CHART_MESSAGES.chordBracket };
    }
    const chord = rest.slice(1, close).trim();
    rest = rest.slice(close + 1);
    const next = rest.indexOf("[");
    const text = next === -1 ? rest : rest.slice(0, next);
    rest = next === -1 ? "" : rest.slice(next);
    segments.push(chord === "" ? { text } : { chord, text });
  }
  return { segments };
}

/** A section's chords in order of play. */
function chordsOf(section: ChartSection | undefined): string[] {
  const chords: string[] = [];
  for (const line of section?.lines ?? [])
    if (line.kind === "lyrics")
      for (const s of line.segments)
        if (s.chord !== undefined) chords.push(s.chord);
  return chords;
}

/** Parses ChordPro into metadata and sections of lines. Never throws. */
export function parseChart(source: string): ParsedChart {
  const meta: ChartMeta = {};
  const sections: ChartSection[] = [];
  const unknownDirectives: string[] = [];
  const errors: ChartError[] = [];
  let current: ChartSection | undefined;
  let lastChorus = SECTION_LABELS.chorus as string;
  let lastChorusSection: ChartSection | undefined;

  const add = (line: ChartLine) => {
    if (current === undefined) {
      if (line.kind === "blank") return;
      current = { kind: "plain", lines: [] };
      sections.push(current);
    }
    current.lines.push(line);
  };

  normalise(source)
    .split("\n")
    .forEach((raw, index) => {
      const lineNo = index + 1;
      const line = raw.trimEnd();
      if (line.trim() === "") return add({ kind: "blank" });
      if (line.trimStart().startsWith("{")) {
        const body = line.trim();
        if (!body.endsWith("}")) {
          errors.push({ line: lineNo, message: CHART_MESSAGES.directiveBrace });
          return;
        }
        const m = /^\{\s*([A-Za-z_][\w-]*)\s*(?::\s*|\s+)?(.*?)\s*\}$/.exec(
          body,
        );
        const rawName = (m?.[1] ?? "").toLowerCase();
        const name = DIRECTIVE_ALIASES[rawName] ?? rawName;
        const value = m?.[2] ?? "";
        const section = /^(start|end)_of_(verse|chorus|bridge)$/.exec(name);
        if (section !== null) {
          const kind = section[2] as Label["kind"];
          if (section[1] === "start") {
            current = { kind, label: value || SECTION_LABELS[kind], lines: [] };
            if (kind === "chorus") {
              lastChorus = current.label ?? lastChorus;
              lastChorusSection = current;
            }
            sections.push(current);
          } else if (current?.kind === kind) {
            current = undefined;
          } else {
            errors.push({
              line: lineNo,
              message: CHART_MESSAGES.endWithoutStart(name),
            });
          }
          return;
        }
        switch (name) {
          case "title":
          case "artist":
            if (value !== "") meta[name] = value;
            return;
          case "key":
            if (value !== "") meta.key = value;
            return;
          case "capo": {
            const capo = readWhole(value, 1, 24);
            if (capo !== undefined) meta.capo = capo;
            return;
          }
          case "tempo": {
            const tempo = readWhole(value, 1, 999);
            if (tempo !== undefined) meta.tempo = tempo;
            return;
          }
          case "duration": {
            const seconds = parseDuration(value);
            if (seconds !== undefined) meta.durationSeconds = seconds;
            return;
          }
          case "comment":
            return add({ kind: "comment", text: value });
          case "chorus":
            current = undefined;
            add({
              kind: "chorus-ref",
              label: value || lastChorus,
              chords: chordsOf(lastChorusSection),
            });
            current = undefined;
            return;
          default:
            if (!unknownDirectives.includes(name)) unknownDirectives.push(name);
            return;
        }
      }
      const { segments, error } = readLyrics(line);
      if (error !== undefined) errors.push({ line: lineNo, message: error });
      add({ kind: "lyrics", segments });
    });

  return { meta, sections, unknownDirectives, errors };
}

/** A chord for display, with ♯ and ♭ on the root and bass note: "Bb/F#" → "B♭/F♯". */
export function formatChord(chord: string): string {
  return chord
    .replace(/^([A-G])#/, "$1♯")
    .replace(/^([A-G])b/, "$1♭")
    .replace(/\/([A-G])#$/, "/$1♯")
    .replace(/\/([A-G])b$/, "/$1♭");
}

// --- Transpose and capo (CHD-3) ---------------------------------------------

const SHARP_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;
const FLAT_NAMES = [
  "C",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "Gb",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
] as const;
/** The usual name of each key centre, by pitch class. */
const MAJOR_KEY_NAMES = [
  "C",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
] as const;
const MINOR_KEY_NAMES = [
  "C",
  "C#",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "Bb",
  "B",
] as const;
const LETTER_PITCH: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

type Tonality = "major" | "minor";

const ROOT = /^([A-G])([#b]?)/;

/** Pitch class (0–11) of a note name like "Bb" or "F#"; undefined for anything else. */
function pitchOf(note: string): number | undefined {
  const m = ROOT.exec(note);
  if (m === null) return undefined;
  const base = LETTER_PITCH[m[1] ?? ""] ?? 0;
  return (base + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + 12) % 12;
}

const mod12 = (n: number) => ((n % 12) + 12) % 12;
const noteName = (pitch: number, flats: boolean) =>
  (flats ? FLAT_NAMES : SHARP_NAMES)[mod12(pitch)] as string;

/**
 * Whether a key is written with flats: any key named with a flat, F major,
 * and D, G, C and F minor. A key name ending in "m" ("Dm") is minor.
 */
export function usesFlats(key: string, tonality?: Tonality): boolean {
  const m = ROOT.exec(key);
  if (m === null) return false;
  if (m[2] === "b") return true;
  if (m[2] === "#") return false;
  const minor =
    tonality === "minor" ||
    (tonality === undefined && /^[A-G][#b]?m(?!aj)/.test(key));
  return minor ? ["D", "G", "C", "F"].includes(m[1] ?? "") : m[1] === "F";
}

/** The usual name of the key at `pitch`; with `flats`, the flat spelling. */
function keyName(pitch: number, tonality: Tonality, flats: boolean): string {
  if (flats) return noteName(pitch, true);
  return (tonality === "minor" ? MINOR_KEY_NAMES : MAJOR_KEY_NAMES)[
    mod12(pitch)
  ] as string;
}

/**
 * A chord moved by `semitones`, root and bass note spelled with flats or
 * sharps; the rest ("m7b5", "add9") is kept. Text that isn't a chord is returned as is.
 */
export function transposeChord(
  chord: string,
  semitones: number,
  flats: boolean,
): string {
  const root = ROOT.exec(chord);
  const pitch = pitchOf(chord);
  if (root === null || pitch === undefined || !isChord(chord)) return chord;
  let rest = chord.slice(root[0].length);
  let bass = "";
  const slash = /\/([A-G][#b]?)$/.exec(rest);
  if (slash !== null) {
    rest = rest.slice(0, slash.index);
    bass = "/" + noteName((pitchOf(slash[1] ?? "") ?? 0) + semitones, flats);
  }
  return noteName(pitch + semitones, flats) + rest + bass;
}

/** The key a chart is written in: its `{key}`'s root, else its first chord's root. */
function writtenKeyOf(chart: ParsedChart): string | undefined {
  const fromMeta =
    chart.meta.key === undefined ? undefined : ROOT.exec(chart.meta.key)?.[0];
  if (fromMeta !== undefined) return fromMeta;
  for (const section of chart.sections)
    for (const line of section.lines)
      if (line.kind === "lyrics")
        for (const s of line.segments)
          if (s.chord !== undefined && isChord(s.chord))
            return ROOT.exec(s.chord)?.[0];
  return undefined;
}

function mapChords(
  chart: ParsedChart,
  map: (chord: string) => string,
): ParsedChart {
  return {
    ...chart,
    sections: chart.sections.map((section) => ({
      ...section,
      lines: section.lines.map((line): ChartLine => {
        if (line.kind === "chorus-ref")
          return { ...line, chords: line.chords.map(map) };
        if (line.kind !== "lyrics") return line;
        return {
          kind: "lyrics",
          segments: line.segments.map((s) =>
            s.chord === undefined ? s : { ...s, chord: map(s.chord) },
          ),
        };
      }),
    })),
  };
}

/** A chart as it is played: chords as fingered, with the capo and the keys they make. */
export interface PlayedChart {
  chart: ParsedChart;
  /** Frets; 0 for no capo. */
  capo: number;
  /** The key the chart was written in (its `{key}`, else its first chord), if any. */
  writtenKey?: string;
  /** The key of the shapes fingered. */
  shapesKey?: string;
  /** The key that sounds: the shapes' key plus the capo. */
  soundsKey?: string;
}

/**
 * A chart in the key it's played in (CHD-3). `key` is the key that should
 * sound (the item's current key); `capo` is the item's capo, else the chart's
 * `{capo}`. The chords show the shapes fingered: `key` minus the capo,
 * respelled for that key. With no `key`, the chart is shown as written.
 */
export function viewChart(
  source: string,
  options: { key?: string; capo?: number; tonality?: Tonality },
): PlayedChart {
  const parsed = parseChart(source);
  const capo = options.capo ?? parsed.meta.capo ?? 0;
  const writtenKey = writtenKeyOf(parsed);
  const writtenPitch =
    writtenKey === undefined ? undefined : pitchOf(writtenKey);
  const metaMinor =
    parsed.meta.key !== undefined && /^[A-G][#b]?m(?!aj)/.test(parsed.meta.key);
  const tonality: Tonality =
    options.tonality ?? (metaMinor ? "minor" : "major");
  if (writtenKey === undefined || writtenPitch === undefined)
    return { chart: parsed, capo };

  const soundPitch =
    options.key === undefined ? undefined : pitchOf(options.key);
  if (options.key === undefined || soundPitch === undefined) {
    return {
      chart: parsed,
      capo,
      writtenKey,
      shapesKey: writtenKey,
      soundsKey: keyName(
        writtenPitch + capo,
        tonality,
        usesFlats(writtenKey, tonality),
      ),
    };
  }
  const shapesPitch = soundPitch - capo;
  const shapesKey =
    capo === 0
      ? options.key
      : keyName(shapesPitch, tonality, usesFlats(options.key, tonality));
  const shift = mod12(shapesPitch - writtenPitch);
  const flats = usesFlats(shapesKey, tonality);
  return {
    chart:
      shift === 0
        ? parsed
        : mapChords(parsed, (c) => transposeChord(c, shift, flats)),
    capo,
    writtenKey,
    shapesKey,
    soundsKey: options.key,
  };
}

/** "Capo 2 · shapes in G, sounds in A"; undefined with no capo. */
export function capoLine(view: PlayedChart): string | undefined {
  if (view.capo <= 0) return undefined;
  if (view.shapesKey === undefined || view.soundsKey === undefined)
    return `Capo ${view.capo}`;
  const show = (k: string) => k.replace(/#/g, "♯").replace(/b/g, "♭");
  return `Capo ${view.capo} · shapes in ${show(view.shapesKey)}, sounds in ${show(view.soundsKey)}`;
}

/** CHD-5: how long a chart takes to scroll when nothing says: 3:30. */
export const DEFAULT_CHART_SECONDS = 210;
/** CHD-5: autoscroll speed as a percentage of "ends with the song". */
export const SCROLL_SPEED = {
  min: 50,
  max: 200,
  step: 10,
  normal: 100,
} as const;

/** How long the chart scrolls for: its `{duration}`, else the typed length, else 3:30. */
export function chartSeconds(source: string, typedSeconds?: number): number {
  return (
    parseChart(source).meta.durationSeconds ??
    typedSeconds ??
    DEFAULT_CHART_SECONDS
  );
}

/** "," (slower) and "." (faster) step the speed 10% at a time, between half and double. */
export function stepScrollSpeed(
  speed: number | undefined,
  direction: 1 | -1,
): number {
  const next = (speed ?? SCROLL_SPEED.normal) + direction * SCROLL_SPEED.step;
  return Math.min(SCROLL_SPEED.max, Math.max(SCROLL_SPEED.min, next));
}

/**
 * CHD-5: pixels a second, so the last line of the chart comes into view as
 * the song ends: the height still hidden below the window over the duration,
 * times the speed. A chart that fits its window doesn't move.
 */
export function scrollSpeed(input: {
  chartHeight: number;
  viewHeight: number;
  durationSeconds: number;
  /** Percent; 100 = ends with the song. */
  speed?: number;
}): number {
  const travel = Math.max(0, input.chartHeight - input.viewHeight);
  const seconds =
    input.durationSeconds > 0 ? input.durationSeconds : DEFAULT_CHART_SECONDS;
  return (travel / seconds) * ((input.speed ?? SCROLL_SPEED.normal) / 100);
}
