import type { TempoPoint } from '@practice-brain/core';

const W = 160;
const H = 40;
const PAD = 5;

const sameLocalDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/**
 * Tempo over the last sessions: a plain line with no axes. Today's point is a
 * filled `--known` dot; clean (Nailed) points are open rings (PRG-5). The values are given as text for screen readers, and
 * `showValues` lists them under the line.
 */
export function Sparkline({
  points,
  today,
  showValues = false,
}: {
  points: readonly TempoPoint[];
  today: Date;
  showValues?: boolean;
}) {
  if (points.length === 0) return null;
  const tempos = points.map((p) => p.tempo);
  // PRG-5: clean points are named for screen readers and ticked in the values.
  const min = Math.min(...tempos);
  const max = Math.max(...tempos);
  const x = (i: number) =>
    points.length === 1 ? W / 2 : PAD + (i * (W - 2 * PAD)) / (points.length - 1);
  const y = (t: number) =>
    max === min ? H / 2 : H - PAD - ((t - min) * (H - 2 * PAD)) / (max - min);
  const values = points.map((p) => (p.clean ? `${p.tempo} clean` : `${p.tempo}`)).join(', ');

  return (
    <figure className="sparkline">
      <svg
        className="sparkline__line"
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        role="img"
        aria-label={`Tempo, last ${points.length} sessions: ${values}`}
      >
        <polyline points={points.map((p, i) => `${x(i)},${y(p.tempo)}`).join(' ')} />
        {points.map((p, i) =>
          sameLocalDay(new Date(p.at), today) ? (
            <circle
              key={p.sessionId}
              className="sparkline__today"
              cx={x(i)}
              cy={y(p.tempo)}
              r={4}
            />
          ) : null,
        )}
        {points.map((p, i) =>
          p.clean === true ? (
            <circle
              key={`clean-${p.sessionId}`}
              className="sparkline__clean"
              cx={x(i)}
              cy={y(p.tempo)}
              r={6}
            />
          ) : null,
        )}
      </svg>
      {showValues && (
        <figcaption className="sparkline__values">
          {points.map((p) => (p.clean ? `${p.tempo} ✓` : `${p.tempo}`)).join(' · ')}
        </figcaption>
      )}
    </figure>
  );
}
