import { daysSincePlayed, type Item, type NewItem } from '@practice-brain/core';
import { useCallback, useEffect, useState } from 'react';
import { useServices } from '../app/AppContext';
import { StatusChip } from '../components/StatusChip';
import { ItemEditor } from './ItemEditor';

type Mode = { kind: 'list' } | { kind: 'add' } | { kind: 'edit'; item: Item };

function tempoText(item: Item) {
  const now = item.tempo === undefined ? '—' : String(item.tempo);
  if (item.targetTempo !== undefined) return <>{`${now} / ${item.targetTempo} bpm`}</>;
  return (
    <>
      {`${now} bpm `}
      {item.status === 'learning' && <span className="muted">no goal</span>}
    </>
  );
}

function playedText(item: Item, now: Date) {
  const days = daysSincePlayed(item, now);
  if (days === undefined) return 'New';
  return days === 1 ? '1 day' : `${days} days`;
}

/** The practice library: every item as one ruled line. */
export function Library() {
  const { repositories, now } = useServices();
  const [items, setItems] = useState<Item[] | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: 'list' });

  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let live = true;
    void repositories.items.list().then((list) => {
      if (live) setItems(list);
    });
    return () => {
      live = false;
    };
  }, [repositories, version]);

  async function add(item: NewItem) {
    await repositories.items.create(item);
    reload();
    setMode({ kind: 'list' });
  }

  async function save(id: string, item: NewItem) {
    // Fields the form can clear are sent as undefined so the update removes them.
    await repositories.items.update(id, {
      currentKey: undefined,
      tempo: undefined,
      targetTempo: undefined,
      ...item,
    });
    reload();
    setMode({ kind: 'list' });
  }

  if (mode.kind === 'edit') {
    const { item } = mode;
    return (
      <main className="page">
        <ItemEditor
          title="Edit item"
          initial={item}
          onSave={(next) => save(item.id, next)}
          onCancel={() => setMode({ kind: 'list' })}
        />
      </main>
    );
  }

  if (mode.kind === 'add') {
    return (
      <main className="page">
        <ItemEditor title="Add item" onSave={add} onCancel={() => setMode({ kind: 'list' })} />
      </main>
    );
  }

  const today = now();
  return (
    <main className="page">
      <header className="page__header">
        <h1>Library</h1>
        <button type="button" className="key key--primary" onClick={() => setMode({ kind: 'add' })}>
          Add item
        </button>
      </header>

      {items !== null && items.length === 0 && (
        <p className="empty">Nothing here yet. Add the first thing you're working on.</p>
      )}

      {items !== null && items.length > 0 && (
        <ul className="library" aria-label="Library items">
          {items.map((item) => (
            <li key={item.id} className="library__row">
              <button
                type="button"
                className="library__name"
                onClick={() => setMode({ kind: 'edit', item })}
              >
                {item.name}
              </button>
              <StatusChip status={item.status} />
              <span className="library__tempo">{tempoText(item)}</span>
              <span className="library__played">{playedText(item, today)}</span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
