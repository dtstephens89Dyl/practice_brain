import { tempoHistory, type TempoPoint } from '@practice-brain/core';
import { useEffect, useState } from 'react';
import { useServices } from '../app/AppContext';
import { Sparkline } from './Sparkline';

/** An item's tempo over its last 10 sessions, with the exact values listed. */
export function TempoHistory({ itemId }: { itemId: string }) {
  const { repositories, now } = useServices();
  const [points, setPoints] = useState<TempoPoint[]>();

  useEffect(() => {
    let live = true;
    void repositories.sessions.listAllEntries().then((entries) => {
      if (live) setPoints(tempoHistory(entries, itemId));
    });
    return () => {
      live = false;
    };
  }, [repositories, itemId]);

  if (points === undefined) return null;
  return (
    <section className="sheet history" aria-labelledby="history-heading">
      <h2 id="history-heading" className="label">
        Tempo history
      </h2>
      {points.length === 0 ? (
        <p>No tempos logged yet.</p>
      ) : (
        <Sparkline points={points} today={now()} showValues />
      )}
    </section>
  );
}
