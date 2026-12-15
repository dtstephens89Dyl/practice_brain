import { describe, expect, it } from 'vitest';
import {
  chartErrorText,
  formatChord,
  fromChordsOverWords,
  isChordLine,
  isChordPro,
  parseChart,
  toChordPro,
} from '../src/chart';

// Fixtures are written for these tests; they are not from any published song.
const pasted = [
  'Capo 2',
  '',
  '[Verse 1]',
  'G         C',
  'Morning light on the harbour',
  'Em      D',
  'Gulls above the pier',
  '',
  '[Chorus]',
  'C    G/B   Am',
  'Sing it slow',
  '',
  '[Intro]',
  'G  C  D  x2',
].join('\n');

describe('chords over words', () => {
  it('chords over words converts to inline chordpro', () => {
    const out = fromChordsOverWords(['G         C', 'Morning light on the harbour'].join('\n'));
    expect(out).toBe('[G]Morning li[C]ght on the harbour');
  });

  it('places a chord past the end of the words after them', () => {
    expect(fromChordsOverWords('     G      D\nGo on')).toBe('Go on[G] [D]');
  });

  it('keeps chord-only lines as chord lines', () => {
    expect(fromChordsOverWords('G  C  D  x2')).toBe('[G]  [C]  [D]  x2');
  });

  it('section labels and capo lines become directives', () => {
    expect(fromChordsOverWords(pasted).split('\n')).toEqual([
      '{capo: 2}',
      '',
      '{start_of_verse: Verse 1}',
      '[G]Morning li[C]ght on the harbour',
      '[Em]Gulls ab[D]ove the pier',
      '',
      '{end_of_verse}',
      '{start_of_chorus: Chorus}',
      '[C]Sing [G/B]it slo[Am]w',
      '',
      '{end_of_chorus}',
      '{start_of_verse: Intro}',
      '[G]  [C]  [D]  x2',
      '{end_of_verse}',
    ]);
  });

  it('reads key lines and capo wording', () => {
    expect(fromChordsOverWords('Key: Bb\nCapo on 3rd fret')).toBe('{key: Bb}\n{capo: 3}');
  });

  it('tells chord lines from words', () => {
    expect(isChordLine('Am  F  C  G')).toBe(true);
    expect(isChordLine('Cmaj7  D7sus4  F#m7b5  Bbadd9  N.C.  |  (x2)')).toBe(true);
    expect(isChordLine('A man walks in')).toBe(false);
    expect(isChordLine('')).toBe(false);
  });
});

describe('chordpro detection', () => {
  it('keeps chordpro as it is', () => {
    const cho = '{title: Harbour}\n[G]Morning [C]light';
    expect(isChordPro(cho)).toBe(true);
    expect(toChordPro(cho)).toBe(cho);
  });

  it('converts pasted chords over words', () => {
    expect(isChordPro(pasted)).toBe(false);
    expect(toChordPro(pasted)).toBe(fromChordsOverWords(pasted));
  });

  it('normalises line endings', () => {
    expect(toChordPro('{title: A}\r\n[G]x')).toBe('{title: A}\n[G]x');
  });
});

describe('parse chart', () => {
  it('parse chart gives sections, lines, chords and words', () => {
    const chart = parseChart(
      [
        '{title: Harbour}',
        '{artist: The Testers}',
        '{key: G}',
        '{capo: 2}',
        '{tempo: 96}',
        '{duration: 3:45}',
        '{c: Gently}',
        '{start_of_verse: Verse 1}',
        '[G]Morning li[C]ght',
        '{end_of_verse}',
        '{soc}',
        '[C] [D]',
        '{eoc}',
        '{chorus}',
      ].join('\n'),
    );
    expect(chart.errors).toEqual([]);
    expect(chart.meta).toEqual({
      title: 'Harbour',
      artist: 'The Testers',
      key: 'G',
      capo: 2,
      tempo: 96,
      durationSeconds: 225,
    });
    expect(chart.sections).toEqual([
      { kind: 'plain', lines: [{ kind: 'comment', text: 'Gently' }] },
      {
        kind: 'verse',
        label: 'Verse 1',
        lines: [
          {
            kind: 'lyrics',
            segments: [
              { chord: 'G', text: 'Morning li' },
              { chord: 'C', text: 'ght' },
            ],
          },
        ],
      },
      {
        kind: 'chorus',
        label: 'Chorus',
        lines: [
          {
            kind: 'lyrics',
            segments: [
              { chord: 'C', text: ' ' },
              { chord: 'D', text: '' },
            ],
          },
        ],
      },
      { kind: 'plain', lines: [{ kind: 'chorus-ref', label: 'Chorus', chords: ['C', 'D'] }] },
    ]);
  });

  it('keeps words before the first chord as their own segment', () => {
    const [section] = parseChart('Oh [G]yes').sections;
    expect(section?.lines).toEqual([
      {
        kind: 'lyrics',
        segments: [{ text: 'Oh ' }, { chord: 'G', text: 'yes' }],
      },
    ]);
  });

  it('keeps blank lines', () => {
    const [section] = parseChart('[G]a\n\n[C]b').sections;
    expect(section?.lines.map((l) => l.kind)).toEqual(['lyrics', 'blank', 'lyrics']);
  });

  it('unknown directives are kept and ignored', () => {
    const source = '{x_custom: 1}\n{new_page}\n[G]a';
    const chart = parseChart(source);
    expect(chart.errors).toEqual([]);
    expect(chart.unknownDirectives).toEqual(['x_custom', 'new_page']);
    expect(chart.sections).toEqual([
      { kind: 'plain', lines: [{ kind: 'lyrics', segments: [{ chord: 'G', text: 'a' }] }] },
    ]);
    expect(toChordPro(source)).toBe(source);
  });

  it('names the line of each error', () => {
    const chart = parseChart('{title: A}\n[G]ok\n[Am words\n{eoc}\n{key: G');
    expect(chart.errors.map(chartErrorText)).toEqual([
      'Line 3: A chord is missing its ].',
      'Line 4: {end_of_chorus} without a start.',
      'Line 5: A directive is missing its }.',
    ]);
  });

  it('closes a section left open at the end', () => {
    const chart = parseChart('{sov}\n[G]a');
    expect(chart.errors).toEqual([]);
    expect(chart.sections).toHaveLength(1);
    expect(chart.sections[0]?.label).toBe('Verse');
  });

  it('reads a capo and duration in seconds or minutes', () => {
    expect(parseChart('{duration: 210}').meta.durationSeconds).toBe(210);
    expect(parseChart('{capo: none}').meta.capo).toBeUndefined();
  });
});

describe('chord display', () => {
  it('shows sharps and flats on the root and bass', () => {
    expect(formatChord('Bb/F#')).toBe('B♭/F♯');
    expect(formatChord('F#m7b5')).toBe('F♯m7b5');
    expect(formatChord('Am')).toBe('Am');
  });
});

describe('chorus again (CHD-2)', () => {
  it('a repeated chorus names its chords, not its words', () => {
    const chart = parseChart('{chorus}\n{soc: Refrain}\n[Am]Sing [F]slow\n{eoc}\n{chorus}');
    const refs = chart.sections.flatMap((s) => s.lines).filter((l) => l.kind === 'chorus-ref');
    expect(refs).toEqual([
      { kind: 'chorus-ref', label: 'Chorus', chords: [] },
      { kind: 'chorus-ref', label: 'Refrain', chords: ['Am', 'F'] },
    ]);
  });
});
