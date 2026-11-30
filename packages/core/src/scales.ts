/**
 * Scale generation (NOT-3): spells a scale in a key and fingers one octave of
 * it, up and back down, in a position on a standard-tuned guitar. Pure
 * functions; the web app turns the result into alphaTex with `scaleTex`.
 */

export type ScaleId =
  | 'major'
  | 'natural-minor'
  | 'dorian'
  | 'mixolydian'
  | 'harmonic-minor'
  | 'major-pentatonic'
  | 'minor-pentatonic'
  | 'blues';

/** CAGED positions 1–5, or three notes per string 1–7 (seven-note scales only). */
export type PositionSystem = 'caged' | '3nps';

interface ScaleDef {
  id: ScaleId;
  name: string;
  /** Semitones above the root. */
  intervals: readonly number[];
  /** Letter steps above the root (0 = root letter), for spelling. */
  degrees: readonly number[];
  /** The seven-note scale whose key signature this one uses. */
  parent: ScaleId;
}

const DIATONIC = [0, 1, 2, 3, 4, 5, 6] as const;

const DEFS: readonly ScaleDef[] = [
  {
    id: 'major',
    name: 'Major',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    degrees: DIATONIC,
    parent: 'major',
  },
  {
    id: 'natural-minor',
    name: 'Natural minor',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    degrees: DIATONIC,
    parent: 'natural-minor',
  },
  {
    id: 'dorian',
    name: 'Dorian',
    intervals: [0, 2, 3, 5, 7, 9, 10],
    degrees: DIATONIC,
    parent: 'dorian',
  },
  {
    id: 'mixolydian',
    name: 'Mixolydian',
    intervals: [0, 2, 4, 5, 7, 9, 10],
    degrees: DIATONIC,
    parent: 'mixolydian',
  },
  {
    id: 'harmonic-minor',
    name: 'Harmonic minor',
    intervals: [0, 2, 3, 5, 7, 8, 11],
    degrees: DIATONIC,
    parent: 'natural-minor',
  },
  {
    id: 'major-pentatonic',
    name: 'Major pentatonic',
    intervals: [0, 2, 4, 7, 9],
    degrees: [0, 1, 2, 4, 5],
    parent: 'major',
  },
  {
    id: 'minor-pentatonic',
    name: 'Minor pentatonic',
    intervals: [0, 3, 5, 7, 10],
    degrees: [0, 2, 3, 4, 6],
    parent: 'natural-minor',
  },
  {
    id: 'blues',
    name: 'Blues',
    intervals: [0, 3, 5, 6, 7, 10],
    degrees: [0, 2, 3, 4, 4, 6],
    parent: 'natural-minor',
  },
];

/** The scales the generator offers, in picker order. */
export const SCALES: readonly { id: ScaleId; name: string }[] = DEFS.map(({ id, name }) => ({
  id,
  name,
}));

/** Root names the generator accepts, in picker order. */
export const SCALE_KEYS = [
  'C',
  'C#',
  'Db',
  'D',
  'D#',
  'Eb',
  'E',
  'F',
  'F#',
  'Gb',
  'G',
  'G#',
  'Ab',
  'A',
  'A#',
  'Bb',
  'B',
] as const;

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11] as const;

/** Open strings, low E to high E, as MIDI numbers. */
const OPEN = [40, 45, 50, 55, 59, 64] as const;
export const MAX_FRET = 24;
/** A CAGED position covers five frets (one per finger plus a stretch). */
const CAGED_SPAN = 4;

function def(id: string): ScaleDef {
  const found = DEFS.find((d) => d.id === id);
  if (found === undefined) throw new Error(`Unknown scale: ${id}`);
  return found;
}

export function isScaleId(id: string): id is ScaleId {
  return DEFS.some((d) => d.id === id);
}

export function scaleName(id: ScaleId): string {
  return def(id).name;
}

const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** xs[i], for indexes the tables guarantee. */
function at<T>(xs: readonly T[], i: number): T {
  const x = xs[i];
  if (x === undefined) throw new Error(`No entry ${i}`);
  return x;
}

function parseRoot(key: string): { letter: number; pc: number } {
  const match = /^([A-Ga-g])(#{1,2}|b{1,2})?$/.exec(key.trim());
  if (match === null) throw new Error(`Unknown key: ${key}`);
  const letter = 'CDEFGAB'.indexOf(at(match, 1).toUpperCase());
  const acc = match[2] ?? '';
  const shift = acc.startsWith('#') ? acc.length : -acc.length;
  return { letter, pc: mod12(at(LETTER_PC, letter) + shift) };
}

export function isScaleKey(key: string): boolean {
  try {
    parseRoot(key);
    return true;
  } catch {
    return false;
  }
}

function accidental(shift: number): string {
  return shift > 0 ? '#'.repeat(shift) : 'b'.repeat(-shift);
}

/** Signed accidentals per note: +1 sharp, -1 flat. */
function spellWithShifts(scale: ScaleDef, key: string): { name: string; shift: number }[] {
  const root = parseRoot(key);
  return scale.intervals.map((interval, i) => {
    const letter = (root.letter + at(scale.degrees, i)) % 7;
    let shift = mod12(root.pc + interval - at(LETTER_PC, letter));
    if (shift > 6) shift -= 12;
    return { name: at(LETTERS, letter) + accidental(shift), shift };
  });
}

/** The scale's note names in the key, e.g. F major → F G A Bb C D E. */
export function spellScale(scale: ScaleId, key: string): string[] {
  return spellWithShifts(def(scale), key).map((n) => n.name);
}

/**
 * Sharps (positive) or flats (negative) in the key signature, from the scale's
 * parent seven-note scale; undefined when no signature of 7 or fewer fits.
 */
export function keySignature(scale: ScaleId, key: string): number | undefined {
  const shifts = spellWithShifts(def(def(scale).parent), key).map((n) => n.shift);
  if (shifts.some((s) => Math.abs(s) > 1)) return undefined;
  const sharps = shifts.filter((s) => s > 0).length;
  const flats = shifts.filter((s) => s < 0).length;
  if (sharps > 0 && flats > 0) return undefined;
  return sharps - flats;
}

/** How many positions a scale has in a system (3 notes per string needs seven notes). */
export function positionCount(scale: ScaleId, system: PositionSystem): number {
  if (system === 'caged') return 5;
  return def(scale).intervals.length === 7 ? 7 : 0;
}

export interface ScaleNote {
  name: string;
  /** alphaTab numbering: 1 is the high E string, 6 the low E. */
  string: number;
  fret: number;
  /** MIDI note number. */
  pitch: number;
}

interface Fingered {
  pitch: number;
  stringIndex: number;
  fret: number;
}

/** Every scale note in a five-fret window, low string first, each pitch once. */
function cagedPattern(pcs: Set<number>, start: number): Fingered[] {
  const out: Fingered[] = [];
  OPEN.forEach((open, stringIndex) => {
    for (let fret = start; fret <= start + CAGED_SPAN; fret++) {
      const pitch = open + fret;
      const last = out.at(-1);
      if (pcs.has(mod12(pitch)) && (last === undefined || pitch > last.pitch)) {
        out.push({ pitch, stringIndex, fret });
      }
    }
  });
  return out;
}

/** Three scale notes on each string, starting on `start` (a fret) of the low E. */
function threePerStringPattern(scale: ScaleDef, rootPc: number, start: number): Fingered[] {
  const pitches: number[] = [];
  for (let pitch = OPEN[0] + start; pitches.length < 18; pitch++) {
    if (scale.intervals.includes(mod12(pitch - rootPc))) pitches.push(pitch);
  }
  return pitches.map((pitch, i) => {
    const stringIndex = Math.floor(i / 3);
    return { pitch, stringIndex, fret: pitch - at(OPEN, stringIndex) };
  });
}

/**
 * One octave of the scale, root to root, up and back down, fingered in a
 * position. Position p starts on a scale note on the low E string: CAGED
 * positions on 5 notes spread through the scale (for a pentatonic, each box
 * in turn), three-per-string positions on degree p. Position 1 is the root.
 */
export function generateScale(
  scale: ScaleId,
  key: string,
  position: number,
  system: PositionSystem = 'caged',
): ScaleNote[] {
  const d = def(scale);
  const count = positionCount(scale, system);
  if (!Number.isInteger(position) || position < 1 || position > count) {
    throw new Error(`No position ${position} for ${d.name} (${system})`);
  }
  const root = parseRoot(key);
  const names = spellWithShifts(d, key).map((n) => n.name);
  const n = d.intervals.length;
  const degree = system === 'caged' ? Math.round(((position - 1) * n) / 5) : position - 1;
  const rootFret = mod12(root.pc - OPEN[0]);
  const lowStart = mod12(rootFret + at(d.intervals, degree));

  const octave = (start: number): Fingered[] => {
    const pattern =
      system === 'caged'
        ? cagedPattern(new Set(d.intervals.map((i) => mod12(root.pc + i))), start)
        : threePerStringPattern(d, root.pc, start);
    const first = pattern.findIndex((f) => mod12(f.pitch - root.pc) === 0);
    return pattern.slice(first, first + n + 1);
  };
  // Low on the neck a three-per-string shape can need a fret below the nut;
  // then the position is played an octave up, from the 12th fret.
  let up = octave(lowStart);
  if (up.some((f) => f.fret < 0)) up = octave(lowStart + 12);
  const run = [...up, ...up.slice(0, -1).reverse()];
  return run.map(({ pitch, stringIndex, fret }) => ({
    name: at(names, d.intervals.indexOf(mod12(pitch - root.pc))),
    string: 6 - stringIndex,
    fret,
    pitch,
  }));
}

const SIGNATURE_NAMES: Record<number, string> = {
  [-7]: 'Cb',
  [-6]: 'Gb',
  [-5]: 'Db',
  [-4]: 'Ab',
  [-3]: 'Eb',
  [-2]: 'Bb',
  [-1]: 'F',
  0: 'C',
  1: 'G',
  2: 'D',
  3: 'A',
  4: 'E',
  5: 'B',
  6: 'F#',
  7: 'C#',
};

const NOTES_PER_BAR = 8;

/** A position's label, e.g. "Position 2" or "Position 3, 3 notes per string". */
export function positionLabel(position: number, system: PositionSystem = 'caged'): string {
  return system === 'caged' ? `Position ${position}` : `Position ${position}, 3 notes per string`;
}

/** alphaTex for a generated scale: eighth notes, bars of 4/4, rests to fill the last bar. */
export function scaleTex(
  scale: ScaleId,
  key: string,
  position: number,
  system: PositionSystem = 'caged',
): string {
  const notes = generateScale(scale, key, position, system);
  const tokens = notes.map((n) => `${n.fret}.${n.string}`);
  while (tokens.length % NOTES_PER_BAR !== 0) tokens.push('r');
  const bars: string[] = [];
  for (let i = 0; i < tokens.length; i += NOTES_PER_BAR) {
    bars.push(tokens.slice(i, i + NOTES_PER_BAR).join(' '));
  }
  const signature = keySignature(scale, key);
  const head = [
    `\\title "${key} ${scaleName(scale).toLowerCase()}"`,
    `\\subtitle "${positionLabel(position, system)}"`,
    ...(signature === undefined ? [] : [`\\ks ${SIGNATURE_NAMES[signature]}`]),
  ];
  return `${head.join(' ')} :8 ${bars.join(' | ')}`;
}
