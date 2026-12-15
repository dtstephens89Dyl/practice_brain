import { capoLine, chartErrorText, formatChord, viewChart, type ChartLine } from '@practice-brain/core';
import { useMemo } from 'react';

/** Only spaces, bar lines, repeats (x2) or N.C. */
const REPEATS_ONLY = /^(?:\s|\||-|%|N\.?C\.?|\(?x\d+\)?|\(?\d+x\)?)*$/i;

/** One line of a chart: each chord sits above the words it starts on. */
function Line({ line }: { line: ChartLine }) {
  switch (line.kind) {
    case 'blank':
      return <div className="chart__blank" />;
    case 'comment':
      return <p className="chart__comment">{line.text}</p>;
    case 'chorus-ref':
      // CHD-2: a repeated chorus shows its chords, not its words again.
      return (
        <>
          <p className="chart__label">{line.label}</p>
          {line.chords.length > 0 && (
            <p className="chart__line chart__line--chords">
              {line.chords.map((chord, i) => (
                <span className="chart__chord" key={i}>
                  {formatChord(chord)}
                </span>
              ))}
            </p>
          )}
        </>
      );
    case 'lyrics': {
      const hasChords = line.segments.some((s) => s.chord !== undefined);
      // A chord line's bar lines and repeats ("| x2") stay on the chord row.
      const words = line.segments.map((s) => s.text).join(' ');
      const chordsOnly = hasChords && REPEATS_ONLY.test(words);
      if (chordsOnly) {
        return (
          <p className="chart__line chart__line--chords">
            {line.segments.map((s, i) => (
              <span className="chart__chord" key={i}>
                {s.chord === undefined ? '' : formatChord(s.chord)}
                <span className="chart__repeat">{s.text}</span>
              </span>
            ))}
          </p>
        );
      }
      const hasWords = line.segments.some((s) => s.text.trim() !== '');
      return (
        <p className={`chart__line${hasWords ? '' : ' chart__line--chords'}`}>
          {line.segments.map((s, i) => (
            <span className="chart__seg" key={i}>
              {hasChords && (
                <span className="chart__chord">
                  {s.chord === undefined ? ' ' : formatChord(s.chord)}
                </span>
              )}
              {hasWords && <span className="chart__words">{s.text === '' ? ' ' : s.text}</span>}
            </span>
          ))}
        </p>
      );
    }
  }
}

/**
 * A chord chart drawn from ChordPro (CHD-1): title, sections with their labels,
 * and chords above the words. A line that can't be read is named, like alphaTex
 * errors; the rest still draws.
 */
export function ChartView({
  source,
  label,
  play = {},
}: {
  source: string;
  label: string;
  /**
   * CHD-3: the key that should sound, the capo and the tonality; the chords
   * show the shapes to finger. Without a key the chart shows as written.
   */
  play?: { key?: string; capo?: number; tonality?: 'major' | 'minor' };
}) {
  const { key, capo, tonality } = play;
  const view = useMemo(
    () => viewChart(source, { key, capo, tonality }),
    [source, key, capo, tonality],
  );
  const { chart } = view;
  const capoText = capoLine(view);
  const [error] = chart.errors;
  const { title, artist } = chart.meta;
  return (
    <div className="chart" role="region" aria-label={label}>
      {error !== undefined && (
        <p className="score__error" role="status">
          {chartErrorText(error)}
        </p>
      )}
      {title !== undefined && (
        <p className="chart__title">
          {title}
          {artist !== undefined && <span className="chart__artist"> · {artist}</span>}
        </p>
      )}
      {capoText !== undefined && <p className="chart__capo">{capoText}</p>}
      {chart.sections.map((section, i) => (
        <section className="chart__section" key={i}>
          {section.label !== undefined && <p className="chart__label">{section.label}</p>}
          {section.lines.map((line, j) => (
            <Line line={line} key={j} />
          ))}
        </section>
      ))}
    </div>
  );
}
