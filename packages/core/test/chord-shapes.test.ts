import { describe, expect, it } from 'vitest';
import {
  CHORD_QUALITIES,
  CHORD_SHAPES,
  chartChords,
  chordDiagram,
  parseChart,
  type ChordQuality,
} from '../src/index';

const TUNING = [40, 45, 50, 55, 59, 64];

describe('chord diagrams (CHD-4)', () => {
  it("every vendored voicing plays the chord's notes", () => {
    expect(CHORD_SHAPES).toHaveLength(12);
    CHORD_SHAPES.forEach((byQuality, root) => {
      for (const [quality, shapes] of Object.entries(byQuality)) {
        const tones = CHORD_QUALITIES[quality as ChordQuality] as readonly number[];
        expect(shapes.length, `${root} ${quality}`).toBeGreaterThanOrEqual(1);
        expect(shapes.length).toBeLessThanOrEqual(2);
        for (const shape of shapes) {
          expect(shape.f).toHaveLength(6);
          const sounded = shape.f.flatMap((fret, string) =>
            fret < 0 ? [] : [((TUNING[string] ?? 0) + fret - root + 120) % 12],
          );
          expect(sounded.length).toBeGreaterThanOrEqual(3);
          expect(sounded).toContain(0);
          for (const pc of sounded) expect(tones, `${root} ${quality} ${shape.f}`).toContain(pc);
          for (const fret of shape.f) expect(fret).toBeLessThanOrEqual(24);
        }
      }
    });
  });

  it('chord names map to diagram data, including flats and slash chords', () => {
    expect(chordDiagram('Bbm7')?.shapes).toBe(CHORD_SHAPES[10]?.m7);
    expect(chordDiagram('A#m7')?.shapes).toBe(CHORD_SHAPES[10]?.m7);
    expect(chordDiagram('Gsus')?.shapes).toBe(CHORD_SHAPES[7]?.sus4);
    expect(chordDiagram('F#m7b5')?.shapes).toBe(CHORD_SHAPES[6]?.m7b5);
    expect(chordDiagram('Ebmaj7')?.shapes).toBe(CHORD_SHAPES[3]?.maj7);
    expect(chordDiagram('C')?.shapes).toBe(CHORD_SHAPES[0]?.major);
    expect(chordDiagram('Am')?.shapes).toBe(CHORD_SHAPES[9]?.minor);
    const slash = chordDiagram('D/F#');
    expect(slash?.shapes).toBe(CHORD_SHAPES[2]?.major);
    expect(slash?.bass).toBe('F#');
    // A chord the data doesn't cover still has a name, with no shapes.
    expect(chordDiagram('Cmaj9')).toEqual({ chord: 'Cmaj9', shapes: [] });
    expect(chordDiagram('N.C.')).toBeUndefined();
  });

  it('lists the chords of a chart once each, in order of first use', () => {
    const chart = parseChart('[G]a [D/F#]b [G]c\n{soc}\n[Em]d [C]e\n{eoc}\n{chorus}');
    expect(chartChords(chart)).toEqual(['G', 'D/F#', 'Em', 'C']);
  });
});
