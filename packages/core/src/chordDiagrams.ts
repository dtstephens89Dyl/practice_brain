/**
 * Chord diagrams (CHD-4): which vendored shapes draw a chord symbol, and the
 * chords a chart uses. Pure data lookups.
 */
import { isChord, type ParsedChart } from './chart';
import { CHORD_SHAPES, type ChordQuality, type ChordShapeData } from './chordShapes';

export { CHORD_QUALITIES, CHORD_SHAPES } from './chordShapes';
export type { ChordQuality, ChordShapeData } from './chordShapes';

/** How chord symbols write each quality. Anything else has no diagram. */
const SUFFIXES: Record<string, ChordQuality> = {
  '': 'major',
  M: 'major',
  maj: 'major',
  m: 'minor',
  min: 'minor',
  '-': 'minor',
  '7': '7',
  dom7: '7',
  maj7: 'maj7',
  M7: 'maj7',
  'Δ': 'maj7',
  'Δ7': 'maj7',
  m7: 'm7',
  min7: 'm7',
  '-7': 'm7',
  sus2: 'sus2',
  sus: 'sus4',
  sus4: 'sus4',
  add9: 'add9',
  add2: 'add9',
  dim: 'dim',
  '°': 'dim',
  o: 'dim',
  aug: 'aug',
  '+': 'aug',
  '#5': 'aug',
  m7b5: 'm7b5',
  min7b5: 'm7b5',
  '-7b5': 'm7b5',
  'ø': 'm7b5',
  'ø7': 'm7b5',
};

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export interface ChordDiagram {
  /** The chord as written, e.g. "D/F#". */
  chord: string;
  /** Voicings to draw, most common first; empty when there is no data. */
  shapes: readonly ChordShapeData[];
  /** A slash chord's bass note, named under the diagram. */
  bass?: string;
}

/** The diagram data for a chord symbol; undefined when it isn't a chord ("N.C."). */
export function chordDiagram(chord: string): ChordDiagram | undefined {
  if (!isChord(chord)) return undefined;
  const m = /^([A-G])([#b]?)(.*?)(?:\/([A-G][#b]?))?$/.exec(chord);
  if (m === null) return undefined;
  const pitch = ((LETTERS[m[1] ?? ''] ?? 0) + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
  const quality = SUFFIXES[m[3] ?? ''];
  const shapes = quality === undefined ? [] : (CHORD_SHAPES[pitch]?.[quality] ?? []);
  return { chord, shapes, ...(m[4] === undefined ? {} : { bass: m[4] }) };
}

/** Every chord a chart uses, once each, in order of first use. */
export function chartChords(chart: ParsedChart): string[] {
  const out: string[] = [];
  const add = (c: string) => {
    if (isChord(c) && !out.includes(c)) out.push(c);
  };
  for (const section of chart.sections)
    for (const line of section.lines) {
      if (line.kind === 'lyrics') for (const s of line.segments) if (s.chord !== undefined) add(s.chord);
      if (line.kind === 'chorus-ref') line.chords.forEach(add);
    }
  return out;
}
