import { formatChord, type ChordShapeData } from '@practice-brain/core';

const STRINGS = 6;
const FRETS = 5;
const W = 120;
const H = 150;
const LEFT = 14;
const TOP = 26;
const GAP_X = (W - 2 * LEFT) / (STRINGS - 1);
const GAP_Y = (H - TOP - 8) / FRETS;

/** The first fret drawn: 1 (with the nut) when the shape fits there, else its lowest fretted note. */
function baseFret(frets: number[]): number {
  const fretted = frets.filter((f) => f > 0);
  if (fretted.length === 0 || Math.max(...fretted) <= FRETS) return 1;
  return Math.min(...fretted);
}

/**
 * One chord shape drawn as a fretboard grid (CHD-4): strings low E to high E
 * left to right, open strings as rings, muted ones as crosses, a barre as a
 * bar. Colours come from the theme through `currentColor`.
 */
export function ChordShape({ shape, label }: { shape: ChordShapeData; label: string }) {
  const base = baseFret(shape.f);
  const x = (s: number) => LEFT + s * GAP_X;
  const y = (fret: number) => TOP + (fret - base + 0.5) * GAP_Y;
  return (
    <span className="diagram__shape">
      {base > 1 && <span className="diagram__fret">{base}fr</span>}
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={label}>
        {Array.from({ length: FRETS + 1 }, (_, i) => (
          <line
            key={`f${i}`}
            x1={LEFT}
            x2={W - LEFT}
            y1={TOP + i * GAP_Y}
            y2={TOP + i * GAP_Y}
            stroke="currentColor"
            strokeWidth={i === 0 && base === 1 ? 6 : 1.5}
          />
        ))}
        {Array.from({ length: STRINGS }, (_, s) => (
          <line key={`s${s}`} x1={x(s)} x2={x(s)} y1={TOP} y2={TOP + FRETS * GAP_Y} stroke="currentColor" strokeWidth={1.5} />
        ))}
        {shape.b.map((fret) => {
          const on = shape.f.flatMap((f, s) => (f === fret ? [s] : []));
          if (on.length < 2) return null;
          const from = Math.min(...on);
          const to = Math.max(...on);
          return (
            <rect
              key={`b${fret}`}
              x={x(from) - 8}
              y={y(fret) - 8}
              width={x(to) - x(from) + 16}
              height={16}
              rx={8}
              fill="currentColor"
            />
          );
        })}
        {shape.f.map((fret, s) => {
          if (fret < 0) {
            return (
              <g key={`m${s}`} stroke="currentColor" strokeWidth={2.5}>
                <line x1={x(s) - 6} x2={x(s) + 6} y1={TOP - 18} y2={TOP - 6} />
                <line x1={x(s) + 6} x2={x(s) - 6} y1={TOP - 18} y2={TOP - 6} />
              </g>
            );
          }
          if (fret === 0) {
            return <circle key={`o${s}`} cx={x(s)} cy={TOP - 12} r={6} fill="none" stroke="currentColor" strokeWidth={2.5} />;
          }
          if (shape.b.includes(fret)) return null;
          return <circle key={`d${s}`} cx={x(s)} cy={y(fret)} r={8} fill="currentColor" />;
        })}
      </svg>
    </span>
  );
}

/** The chord's name over its shape; a slash chord names its bass note under it. */
export function ChordDiagramView({
  chord,
  shape,
  bass,
}: {
  chord: string;
  shape?: ChordShapeData;
  bass?: string;
}) {
  return (
    <>
      <span className="diagram__name">{formatChord(chord)}</span>
      {shape === undefined ? (
        <span className="diagram__none">No diagram</span>
      ) : (
        <ChordShape shape={shape} label={`${formatChord(chord)} shape`} />
      )}
      {bass !== undefined && <span className="diagram__bass">{formatChord(bass)} in the bass</span>}
    </>
  );
}
