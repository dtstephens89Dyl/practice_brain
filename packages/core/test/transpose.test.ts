import { describe, expect, it } from 'vitest';
import { capoLine, transposeChord, usesFlats, viewChart, type ParsedChart } from '../src/index';

/** Every chord of a chart, in order. */
const chords = (chart: ParsedChart) =>
  chart.sections.flatMap((s) =>
    s.lines.flatMap((l) =>
      l.kind === 'lyrics'
        ? l.segments.flatMap((g) => (g.chord === undefined ? [] : [g.chord]))
        : l.kind === 'chorus-ref'
          ? l.chords
          : [],
    ),
  );

// Written for these tests; not from any published song.
const IN_G = '{key: G}\n[G]Morning [D/F#]light [C]on the [Em]harbour\n{soc}\n[Cadd9]Sing [D]slow\n{eoc}\n{chorus}';

describe('transpose and capo (CHD-3)', () => {
  it('transposes roots and bass notes and keeps suffixes', () => {
    expect(transposeChord('D/F#', 2, false)).toBe('E/G#');
    expect(transposeChord('Cadd9', 2, false)).toBe('Dadd9');
    expect(transposeChord('F#m7b5', 1, false)).toBe('Gm7b5');
    expect(transposeChord('Bbmaj7', -2, true)).toBe('Abmaj7');
    expect(transposeChord('G', 12, false)).toBe('G');
    expect(transposeChord('N.C.', 3, false)).toBe('N.C.');
  });

  it('spells chords for the target key', () => {
    expect(chords(viewChart(IN_G, { key: 'A' }).chart)).toEqual([
      'A', 'E/G#', 'D', 'F#m', 'Dadd9', 'E', 'Dadd9', 'E',
    ]);
    expect(chords(viewChart(IN_G, { key: 'Ab' }).chart)).toEqual([
      'Ab', 'Eb/G', 'Db', 'Fm', 'Dbadd9', 'Eb', 'Dbadd9', 'Eb',
    ]);
    // Same pitch, other spelling: the key's own name decides.
    expect(chords(viewChart(IN_G, { key: 'G#' }).chart)[0]).toBe('G#');
    expect(usesFlats('F')).toBe(true);
    expect(usesFlats('G')).toBe(false);
    expect(usesFlats('D', 'minor')).toBe(true);
    expect(usesFlats('E', 'minor')).toBe(false);
  });

  it('keeps the chart as written without a key, or in its own key', () => {
    const asWritten = chords(viewChart(IN_G, {}).chart);
    expect(asWritten).toEqual(['G', 'D/F#', 'C', 'Em', 'Cadd9', 'D', 'Cadd9', 'D']);
    expect(chords(viewChart(IN_G, { key: 'G' }).chart)).toEqual(asWritten);
  });

  it("uses the first chord's root when the chart names no key", () => {
    const view = viewChart('[Em]Gulls [D]above', { key: 'F#' });
    expect(view.writtenKey).toBe('E');
    expect(chords(view.chart)).toEqual(['F#m', 'E']);
  });

  it('capo shows shapes below the sounding key', () => {
    const chart = '{key: G}\n{capo: 2}\n[G]Morning [D]light';
    const inA = viewChart(chart, { key: 'A' });
    expect(chords(inA.chart)).toEqual(['G', 'D']);
    expect(capoLine(inA)).toBe('Capo 2 · shapes in G, sounds in A');

    const inB = viewChart(chart, { key: 'B' });
    expect(chords(inB.chart)).toEqual(['A', 'E']);
    expect(capoLine(inB)).toBe('Capo 2 · shapes in A, sounds in B');

    // The item's own capo wins over the chart's; 0 means no capo.
    const capo4 = viewChart(chart, { key: 'B', capo: 4 });
    expect(chords(capo4.chart)).toEqual(['G', 'D']);
    expect(capoLine(capo4)).toBe('Capo 4 · shapes in G, sounds in B');
    const none = viewChart(chart, { key: 'A', capo: 0 });
    expect(chords(none.chart)).toEqual(['A', 'E']);
    expect(capoLine(none)).toBeUndefined();

    // Without a key the chart sounds where it was written.
    expect(capoLine(viewChart(chart, {}))).toBe('Capo 2 · shapes in G, sounds in A');
    expect(capoLine(viewChart('{key: F}\n{capo: 1}\n[F]x', {}))).toBe(
      'Capo 1 · shapes in F, sounds in G♭',
    );
  });
});
