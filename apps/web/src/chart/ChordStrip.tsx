import { chordDiagram } from '@practice-brain/core';
import { ChordDiagramView } from './ChordDiagram';

/**
 * CHD-4: a diagram for every chord a chart uses, in order of first use.
 * A chord with more than one voicing is a key: tapping it shows the next one.
 */
export function ChordStrip({
  chords,
  voicings = {},
  onVoicing,
}: {
  chords: readonly string[];
  /** The voicing chosen for each chord; unset = the first. */
  voicings?: Readonly<Record<string, number>>;
  onVoicing?: (chord: string, voicing: number) => void;
}) {
  if (chords.length === 0) return null;
  return (
    <ul className="diagrams" aria-label="Chord diagrams">
      {chords.map((chord) => {
        const diagram = chordDiagram(chord);
        const count = diagram?.shapes.length ?? 0;
        const index = Math.min(voicings[chord] ?? 0, Math.max(0, count - 1));
        const view = <ChordDiagramView chord={chord} shape={diagram?.shapes[index]} bass={diagram?.bass} />;
        return (
          <li key={chord} className="diagram">
            {count > 1 && onVoicing !== undefined ? (
              <button
                type="button"
                className="diagram__key"
                aria-label={`${chord}, voicing ${index + 1} of ${count}`}
                onClick={() => onVoicing(chord, (index + 1) % count)}
              >
                {view}
              </button>
            ) : (
              view
            )}
          </li>
        );
      })}
    </ul>
  );
}
