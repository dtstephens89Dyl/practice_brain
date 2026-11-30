import { Suspense, lazy, type ComponentProps } from 'react';

const ScoreViewChunk = lazy(() => import('./ScoreView').then((m) => ({ default: m.ScoreView })));

/** ScoreView, loaded on first use so alphaTab stays out of the main bundle. */
export function LazyScoreView(props: ComponentProps<typeof ScoreViewChunk>) {
  return (
    <Suspense fallback={<p className="score__loading">Loading the score…</p>}>
      <ScoreViewChunk {...props} />
    </Suspense>
  );
}
