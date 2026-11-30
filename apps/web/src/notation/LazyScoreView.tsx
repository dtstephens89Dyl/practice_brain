import { Suspense, lazy, type ComponentProps } from 'react';

const ScoreViewChunk = lazy(() => import('./ScoreView').then((m) => ({ default: m.ScoreView })));

/** ScoreView, loaded on first use so alphaTab stays out of the main bundle. */
export function LazyScoreView(props: ComponentProps<typeof ScoreViewChunk>) {
  return (
    <Suspense
      fallback={
        <div className="score">
          {props.controls !== undefined && <div className="score__controls">{props.controls}</div>}
          <p className="score__loading">Loading the score…</p>
        </div>
      }
    >
      <ScoreViewChunk {...props} />
    </Suspense>
  );
}
