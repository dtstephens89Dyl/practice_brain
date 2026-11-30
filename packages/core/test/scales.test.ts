import { describe, expect, it } from 'vitest';
import {
  MAX_FRET,
  SCALES,
  SCALE_KEYS,
  generateScale,
  keySignature,
  positionCount,
  scaleTex,
  spellScale,
  type PositionSystem,
} from '../src/scales';

describe('scale generation', () => {
  it('A minor pentatonic position 1 starts on fret 5 of the low E', () => {
    const notes = generateScale('minor-pentatonic', 'A', 1);
    expect(notes[0]).toEqual({ name: 'A', string: 6, fret: 5, pitch: 45 });
    // One octave up and back down: A C D E G A G E D C A.
    expect(notes.map((n) => n.name)).toEqual([
      'A',
      'C',
      'D',
      'E',
      'G',
      'A',
      'G',
      'E',
      'D',
      'C',
      'A',
    ]);
    expect(notes.map((n) => `${n.fret}.${n.string}`).slice(0, 6)).toEqual([
      '5.6',
      '8.6',
      '5.5',
      '7.5',
      '5.4',
      '7.4',
    ]);
  });

  it('C major has no sharps or flats', () => {
    expect(spellScale('major', 'C')).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
    expect(keySignature('major', 'C')).toBe(0);
  });

  it('F major spells B flat, not A sharp', () => {
    expect(spellScale('major', 'F')).toEqual(['F', 'G', 'A', 'Bb', 'C', 'D', 'E']);
    expect(generateScale('major', 'F', 1).map((n) => n.name)).toContain('Bb');
    expect(keySignature('major', 'F')).toBe(-1);
    expect(scaleTex('major', 'F', 1)).toContain('\\ks F');
  });

  it('every generated fret is between 0 and 24', () => {
    for (const { id } of SCALES) {
      for (const key of SCALE_KEYS) {
        for (const system of ['caged', '3nps'] as PositionSystem[]) {
          for (let p = 1; p <= positionCount(id, system); p++) {
            const notes = generateScale(id, key, p, system);
            const size = spellScale(id, key).length;
            expect(notes).toHaveLength(size * 2 + 1);
            expect(notes.at(-1)?.pitch).toBe(notes[0]?.pitch);
            expect((notes[size]?.pitch ?? 0) - (notes[0]?.pitch ?? 0)).toBe(12);
            for (const n of notes) {
              expect(n.fret).toBeGreaterThanOrEqual(0);
              expect(n.fret).toBeLessThanOrEqual(MAX_FRET);
              expect(n.string).toBeGreaterThanOrEqual(1);
              expect(n.string).toBeLessThanOrEqual(6);
            }
          }
        }
      }
    }
  });

  it('transposing up a fourth moves every note by 5 semitones', () => {
    for (const { id } of SCALES) {
      const inA = generateScale(id, 'A', 1);
      const inD = generateScale(id, 'D', 1);
      expect(inD.map((n) => n.pitch)).toEqual(inA.map((n) => n.pitch + 5));
    }
  });

  it('spells modes, harmonic minor and blues from their own root', () => {
    expect(spellScale('dorian', 'D')).toEqual(['D', 'E', 'F', 'G', 'A', 'B', 'C']);
    expect(spellScale('mixolydian', 'G')).toEqual(['G', 'A', 'B', 'C', 'D', 'E', 'F']);
    expect(spellScale('harmonic-minor', 'A')).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G#']);
    expect(spellScale('blues', 'A')).toEqual(['A', 'C', 'D', 'Eb', 'E', 'G']);
    expect(spellScale('natural-minor', 'Eb')).toEqual(['Eb', 'F', 'Gb', 'Ab', 'Bb', 'Cb', 'Db']);
    expect(keySignature('harmonic-minor', 'A')).toBe(0);
    expect(keySignature('minor-pentatonic', 'E')).toBe(1);
  });

  it('three-notes-per-string positions put three notes on each string', () => {
    const notes = generateScale('major', 'G', 1, '3nps');
    expect(notes[0]).toMatchObject({ name: 'G', string: 6, fret: 3 });
    expect(notes.slice(0, 8).map((n) => n.string)).toEqual([6, 6, 6, 5, 5, 5, 4, 4]);
    expect(positionCount('minor-pentatonic', '3nps')).toBe(0);
    expect(() => generateScale('minor-pentatonic', 'A', 1, '3nps')).toThrow();
  });

  it('writes alphaTex in bars of eight eighth notes', () => {
    const tex = scaleTex('minor-pentatonic', 'A', 1);
    expect(tex).toBe(
      '\\title "A minor pentatonic" \\subtitle "Position 1" \\ks C :8 ' +
        '5.6 8.6 5.5 7.5 5.4 7.4 5.4 7.5 | 5.5 8.6 5.6 r r r r r',
    );
  });
});
