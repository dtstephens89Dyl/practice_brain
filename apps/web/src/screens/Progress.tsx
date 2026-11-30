import {
  ITEM_TYPES,
  averagePercentOfGoal,
  goalHeadline,
  progressRows,
  tempoHistory,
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
        repositories.items.list(),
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

  return (
    <main className="page progress">
      <h1>Progress</h1>
      {average !== undefined && <p className="progress__headline">{goalHeadline(average)}</p>}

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
