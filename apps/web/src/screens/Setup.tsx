import {
  SESSION_LENGTHS,
  generateSession,
  latestOutcomes,
  shortfallMessage,
  type Item,
  type SessionEntry,
  type SessionLength,
  type SessionMode,
} from '@practice-brain/core';
import { useEffect, useMemo, useState } from 'react';
import { useServices } from '../app/AppContext';
import { ModeSelector } from '../components/ModeSelector';
import { readSetupChoice, writeSetupChoice, type SetupChoice } from './setupPrefs';

interface Library {
  items: Item[];
  entries: SessionEntry[];
}

/** Session setup: pick a mode and a length, see the set list, start. */
export function Setup() {
  const { repositories, now, newSeed } = useServices();
  const [choice, setChoice] = useState<SetupChoice>(readSetupChoice);
  const [seed] = useState(newSeed);
  const [library, setLibrary] = useState<Library | null>(null);

  useEffect(() => {
    let live = true;
    void Promise.all([repositories.items.list(), repositories.sessions.listAllEntries()]).then(
      ([items, entries]) => {
        if (live) setLibrary({ items, entries });
      },
    );
    return () => {
      live = false;
    };
  }, [repositories]);

  const choose = (next: Partial<SetupChoice>) => {
    const merged = { ...choice, ...next };
    setChoice(merged);
    writeSetupChoice(merged);
  };

  const result = useMemo(
    () =>
      library === null
        ? null
        : generateSession({
            items: library.items,
            mode: choice.mode,
            lengthMinutes: choice.lengthMinutes,
            now: now(),
            seed,
            lastOutcomes: latestOutcomes(library.entries),
          }),
    [library, choice, seed, now],
  );

  const byId = useMemo(() => new Map(library?.items.map((i) => [i.id, i])), [library]);
  const message = result === null ? undefined : shortfallMessage(result, choice.mode);

  return (
    <main className="page setup">
      <h1>Practice</h1>

      <section className="setup__choices" aria-label="Session">
        <ModeSelector value={choice.mode} onChange={(mode: SessionMode) => choose({ mode })} />
        <div className="lengths" role="group" aria-label="Length">
          {SESSION_LENGTHS.map((len: SessionLength) => (
            <button
              key={len}
              type="button"
              className="filter length"
              aria-pressed={choice.lengthMinutes === len}
              onClick={() => choose({ lengthMinutes: len })}
            >
              {len} min
            </button>
          ))}
        </div>
      </section>

      {message !== undefined && <p className="setup__note">{message}</p>}

      {result !== null && result.entries.length === 0 && (
        <p className="empty">
          Nothing to practise yet. Add items to your library first.
        </p>
      )}

      {result !== null && result.entries.length > 0 && (
        <>
          <ol className="preview" aria-label="Set list">
            {result.entries.map((e) => (
              <li key={e.itemId} className="preview__row">
                <span className="preview__name">{byId.get(e.itemId)?.name}</span>
              </li>
            ))}
          </ol>
          <div className="setup__actions">
            <button type="button" className="key key--primary key--large">
              Start session
            </button>
          </div>
        </>
      )}
    </main>
  );
}
