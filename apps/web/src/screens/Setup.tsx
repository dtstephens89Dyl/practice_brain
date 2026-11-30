import {
  SESSION_LENGTHS,
  cleanFilters,
  filterChoices,
  formatKey,
  generateSession,
  latestOutcomes,
  shortfallMessage,
  type Item,
  type SessionEntry,
  type SessionFilters,
  type SessionLength,
  type SessionMode,
} from '@practice-brain/core';
import { useEffect, useMemo, useState } from 'react';
import { useServices } from '../app/AppContext';
import { ChipPicker } from '../components/ChipPicker';
import { ModeSelector } from '../components/ModeSelector';
import { StatusChip } from '../components/StatusChip';
import { keyLabel } from './labels';
import { readSetupChoice, writeSetupChoice, type SetupChoice } from './setupPrefs';

interface Library {
  items: Item[];
  entries: SessionEntry[];
}

interface SetupProps {
  /** Called with the new session's id once it and its entries are saved. */
  onStarted?: (sessionId: string) => void;
}

/** Session setup: pick a mode and a length, see the set list, start. */
export function Setup({ onStarted }: SetupProps) {
  const { repositories, now, newSeed } = useServices();
  const [choice, setChoice] = useState<SetupChoice>(readSetupChoice);
  const [seed, setSeed] = useState(newSeed);
  const [starting, setStarting] = useState(false);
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

  /** GEN-10: the genres, techniques and keys used in the library. */
  const choices = useMemo(
    () => (library === null ? null : filterChoices(library.items)),
    [library],
  );
  /** The remembered filters, minus values no longer in the library. */
  const filters = useMemo<SessionFilters | undefined>(() => {
    if (choices === null) return undefined;
    return cleanFilters({
      genres: choice.filters.genres?.filter((g) => choices.genres.includes(g)),
      tags: choice.filters.tags?.filter((t) => choices.tags.includes(t)),
      keys: choice.filters.keys?.filter((k) => choices.keys.includes(k)),
    });
  }, [choice.filters, choices]);

  function toggleFilter(row: keyof SessionFilters, value: string) {
    const current = choice.filters[row] ?? [];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    choose({ filters: { ...choice.filters, [row]: next } });
  }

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
            ...(filters === undefined ? {} : { filters }),
          }),
    [library, choice.mode, choice.lengthMinutes, filters, seed, now],
  );

  async function start() {
    if (result === null || result.entries.length === 0) return;
    setStarting(true);
    try {
      const session = await repositories.sessions.create({
        mode: choice.mode,
        lengthMinutes: choice.lengthMinutes,
        seed,
        status: 'in-progress',
        startedAt: now().toISOString(),
        ...(filters === undefined ? {} : { filters }),
      });
      await repositories.sessions.createEntries(
        result.entries.map((e, position) => ({
          sessionId: session.id,
          itemId: e.itemId,
          position,
          plannedSeconds: e.plannedSeconds,
          ...(e.warmUp ? { warmUp: true } : {}),
          // GEN-10: a key filter sets the key each item is played in.
          ...(e.key === undefined ? {} : { key: e.key }),
        })),
      );
      onStarted?.(session.id);
    } finally {
      setStarting(false);
    }
  }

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

      {choices !== null &&
        (choices.genres.length > 0 || choices.tags.length > 0 || choices.keys.length > 0) && (
          <section className="setup__filters" aria-label="Filters">
            {choices.genres.length > 0 && (
              <ChipPicker
                legend="Genre"
                options={choices.genres.map((g) => ({ value: g, label: g }))}
                selected={filters?.genres ?? []}
                onToggle={(g) => toggleFilter('genres', g)}
              />
            )}
            {choices.tags.length > 0 && (
              <ChipPicker
                legend="Technique"
                options={choices.tags.map((t) => ({ value: t, label: t }))}
                selected={filters?.tags ?? []}
                onToggle={(t) => toggleFilter('tags', t)}
              />
            )}
            {choices.keys.length > 0 && (
              <ChipPicker
                legend="Key"
                options={choices.keys.map((k) => ({ value: k, label: formatKey(k) }))}
                selected={filters?.keys ?? []}
                onToggle={(k) => toggleFilter('keys', k)}
              />
            )}
          </section>
        )}

      {message !== undefined && <p className="setup__note">{message}</p>}

      {result !== null && result.entries.length === 0 && (
        <p className="empty">
          Nothing to practise yet. Add items to your library first.
        </p>
      )}

      {result !== null && result.entries.length > 0 && (
        <>
          <ol className="preview" aria-label="Set list">
            {result.entries.map((e) => {
              const item = byId.get(e.itemId);
              if (item === undefined) return null;
              return (
                <li key={e.itemId} className="preview__row">
                  <span className="preview__name">{item.name}</span>
                  <StatusChip status={item.status} />
                  <span className="preview__key">{keyLabel(item, e.key ?? item.currentKey) ?? '—'}</span>
                  <span className="preview__tempo">
                    {item.tempo === undefined ? '— bpm' : `${item.tempo} bpm`}
                  </span>
                </li>
              );
            })}
          </ol>
          <div className="setup__actions">
            <button type="button" className="key key--large" onClick={() => setSeed(newSeed())}>
              Reshuffle
            </button>
            <button
              type="button"
              className="key key--primary key--large"
              onClick={() => void start()}
              disabled={starting}
            >
              Start session
            </button>
          </div>
        </>
      )}
    </main>
  );
}
