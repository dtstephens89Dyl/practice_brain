import {
  FROM_MEMORY_LABEL,
  ITEM_TYPES,
  averagePercentOfGoal,
  fromMemoryCount,
  goalHeadline,
  practiceTimeLabel,
  progressRows,
  tempoHistory,
  typeBreakdown,
  type Item,
  type ItemType,
  type ProgressSort,
  type SessionEntry,
} from '@practice-brain/core';
import { useEffect, useState } from 'react';
import { useServices } from '../app/AppContext';
import { Sparkline } from '../components/Sparkline';
import { StatusChip } from '../components/StatusChip';
import { TYPE_LABELS } from './labels';

interface Records {
  items: Item[];
  entries: SessionEntry[];
}

/** PRG-8: where every item stands against its goal. */
export function Progress() {
  const { repositories, now } = useServices();
  const [records, setRecords] = useState<Records>();
  const [sort, setSort] = useState<ProgressSort>('goal');
  const [type, setType] = useState<ItemType | 'all'>('all');

  useEffect(() => {
    let live = true;
    void (async () => {
      const [items, entries] = await Promise.all([
        // Deleted items keep their practised time in the type cards.
        repositories.items.list({ includeDeleted: true }),
        repositories.sessions.listAllEntries(),
      ]);
      if (live) setRecords({ items, entries });
    })();
    return () => {
      live = false;
    };
  }, [repositories]);

  if (records === undefined) return null;
  const average = averagePercentOfGoal(records.items, records.entries);
  const rows = progressRows(records.items, records.entries, {
    sort,
    ...(type === 'all' ? {} : { type }),
  });
  const today = now();
  const breakdown = typeBreakdown(records.items, records.entries, today);
  const songs = records.items.filter((i) => i.type === 'song');
  const memory = fromMemoryCount(songs, records.entries);

  return (
    <main className="page progress">
      <h1>Progress</h1>
      {average !== undefined && <p className="progress__headline">{goalHeadline(average)}</p>}

      {/* PRG-9: one card per type, to keep the library balanced. */}
      <div className="kpis">
        {breakdown.map((b) => (
          <section
            key={b.type}
            className="sheet kpi breakdown"
            aria-labelledby={`breakdown-${b.type}`}
          >
            <h2 id={`breakdown-${b.type}`} className="label">
              {TYPE_LABELS[b.type]}s
            </h2>
            <p className="balance__counts">
              <span className="balance__known">
                <span aria-hidden="true">●</span> {b.known} Known
              </span>
              <span>
                <span aria-hidden="true">◐</span> {b.learning} Learning
              </span>
            </p>
            <p className="breakdown__time">{practiceTimeLabel(b.monthSeconds)} this month</p>
            {b.type === 'song' && memory.total > 0 && (
              <p className="breakdown__time">
                {FROM_MEMORY_LABEL}: {memory.played} of {memory.total}
              </p>
            )}
          </section>
        ))}
      </div>

      <div className="library__tools">
        <div className="filters" role="group" aria-label="Type">
          {(['all', ...ITEM_TYPES] as const).map((t) => (
            <button
              key={t}
              type="button"
              className="filter"
              aria-pressed={type === t}
              onClick={() => setType(t)}
            >
              {t === 'all' ? 'All' : `${TYPE_LABELS[t]}s`}
            </button>
          ))}
        </div>
        <div className="field field--inline">
          <label htmlFor="progress-sort">Sort</label>
          <select
            id="progress-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as ProgressSort)}
          >
            <option value="goal">% of goal, lowest first</option>
            <option value="name">Name</option>
          </select>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="muted">No items with a tempo yet.</p>
      ) : (
        <table className="progress__table">
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Status</th>
              <th scope="col" className="num">
                Working
              </th>
              <th scope="col" className="num">
                Top
              </th>
              <th scope="col" className="num">
                Target
              </th>
              <th scope="col" className="num">
                % of goal
              </th>
              <th scope="col">Last 10</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.item.id}>
                <th scope="row" className="progress__name">
                  {r.item.name}
                </th>
                <td>
                  <StatusChip status={r.item.status} />
                </td>
                <td className="num">{r.working ?? '—'}</td>
                <td className="num">{r.clean ?? '—'}</td>
                <td className="num">{r.target ?? '—'}</td>
                <td className="num">{r.percent === undefined ? '—' : `${r.percent}%`}</td>
                <td>
                  <Sparkline points={tempoHistory(records.entries, r.item.id)} today={today} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
