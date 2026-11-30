import {
  daysSincePlayed,
  otherStatus,
  statusPatch,
  type Item,
  type NewItem,
} from '@practice-brain/core';
import { useCallback, useEffect, useState } from 'react';
import { useServices } from '../app/AppContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { StatusChip } from '../components/StatusChip';
import { Toast } from '../components/Toast';
import { ItemEditor } from './ItemEditor';

type Mode = { kind: 'list' } | { kind: 'add' } | { kind: 'edit'; item: Item };

function tempoText(item: Item, onSetGoal?: () => void) {
  const now = item.tempo === undefined ? '—' : String(item.tempo);
  if (item.targetTempo !== undefined) return <>{`${now} / ${item.targetTempo} bpm`}</>;
  return (
    <>
      {`${now} bpm `}
      {item.status === 'learning' &&
        (onSetGoal === undefined ? (
          <span className="muted">no goal</span>
        ) : (
          <button type="button" className="link" onClick={onSetGoal}>
            Set a goal tempo?
          </button>
        ))}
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
  const [confirming, setConfirming] = useState(false);
  const [removed, setRemoved] = useState<Item | null>(null);
  /** Items just switched to Learning without a goal: their row asks for one. */
  const [askGoal, setAskGoal] = useState<ReadonlySet<string>>(new Set());
  const dismissToast = useCallback(() => setRemoved(null), []);
  const cancelRemove = useCallback(() => setConfirming(false), []);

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

  async function toggleStatus(item: Item) {
    const next = otherStatus(item.status);
    await repositories.items.update(item.id, statusPatch(item, next, now()));
    setAskGoal((ids) => {
      const out = new Set(ids);
      if (next === 'learning' && item.targetTempo === undefined) out.add(item.id);
      else out.delete(item.id);
      return out;
    });
    reload();
  }

  async function save(original: Item, item: NewItem) {
    // Fields the form can clear are sent as undefined so the update removes them.
    await repositories.items.update(original.id, {
      currentKey: undefined,
      tempo: undefined,
      targetTempo: undefined,
      ...item,
      ...statusPatch(original, item.status, now()),
    });
    reload();
    setMode({ kind: 'list' });
  }

  async function remove(item: Item) {
    await repositories.items.delete(item.id);
    setConfirming(false);
    setRemoved(item);
    reload();
    setMode({ kind: 'list' });
  }

  async function undoRemove(item: Item) {
    await repositories.items.restore(item.id);
    setRemoved(null);
    reload();
  }

  if (mode.kind === 'edit') {
    const { item } = mode;
    return (
      <main className="page">
        <ItemEditor
          title="Edit item"
          initial={item}
          onSave={(next) => save(item, next)}
          onCancel={() => setMode({ kind: 'list' })}
          onRemove={() => setConfirming(true)}
        />
        {confirming && (
          <ConfirmDialog
            message={`Remove ${item.name} from your library? Past sessions keep their history.`}
            confirmLabel="Remove"
            onConfirm={() => void remove(item)}
            onCancel={cancelRemove}
          />
        )}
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
              <StatusChip status={item.status} onToggle={() => void toggleStatus(item)} />
              <span className="library__tempo">
                {tempoText(
                  item,
                  askGoal.has(item.id) ? () => setMode({ kind: 'edit', item }) : undefined,
                )}
              </span>
              <span className="library__played">{playedText(item, today)}</span>
            </li>
          ))}
        </ul>
      )}

      {removed !== null && (
        <Toast
          key={removed.id}
          message={`Removed ${removed.name}.`}
          actionLabel="Undo"
          onAction={() => void undoRemove(removed)}
          onDismiss={dismissToast}
        />
      )}
    </main>
  );
}
