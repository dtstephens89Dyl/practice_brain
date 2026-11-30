import {
  MODE_LABELS,
  actualSeconds,
  atGoal,
  initialSessionState,
  nailedSuggestion,
  nudgeTempo,
  outcomePatch,
  sessionReducer,
  type Item,
  type Outcome,
  type Session,
  type SessionEntry,
  type SessionEntryPatch,
} from '@practice-brain/core';
import { useEffect, useReducer, useRef, useState } from 'react';
import { useServices } from '../../app/AppContext';
import { StatusChip } from '../../components/StatusChip';
import { playClick, readSoundOn } from '../../app/sound';
import { Timer } from './Timer';

export const LOG_KEYS: { outcome: Outcome; label: string; shortcut: string }[] = [
  { outcome: 'nailed', label: 'Nailed it', shortcut: '1' },
  { outcome: 'done', label: 'Done', shortcut: '2' },
  { outcome: 'struggled', label: 'Struggled', shortcut: '3' },
  { outcome: 'skipped', label: 'Skip', shortcut: '4' },
];

/** How long the Logging state stays before moving on by itself. */
export const LOGGING_MS = 4000;

interface Loaded {
  session: Session;
  entries: SessionEntry[];
  items: Map<string, Item>;
}

export function SessionScreen({ sessionId, onExit }: { sessionId: string; onExit: () => void }) {
  const { repositories } = useServices();
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      const session = await repositories.sessions.get(sessionId);
      const entries = await repositories.sessions.listEntries(sessionId);
      const items = await repositories.items.list({ includeDeleted: true });
      if (live && session !== undefined) {
        setLoaded({ session, entries, items: new Map(items.map((i) => [i.id, i])) });
      }
    })();
    return () => {
      live = false;
    };
  }, [repositories, sessionId]);

  if (loaded === null) return null;
  return <RunningSession {...loaded} onExit={onExit} />;
}

function RunningSession({
  session,
  entries,
  items: loadedItems,
  onExit,
}: Loaded & { onExit: () => void }) {
  const { now, repositories } = useServices();
  const [items, setItems] = useState(loadedItems);
  /** The pencil suggestion after Nailed it, shown until the next item. */
  const [suggestion, setSuggestion] = useState<string>();
  /** Nudged tempos, by entry index. */
  const [tempos, setTempos] = useState<ReadonlyMap<number, number>>(new Map());
  /** Bumped by a nudge or note while Logging, to restart the 4-second hold. */
  const [holdKey, setHoldKey] = useState(0);
  /** When the current entry was logged, so later saves keep that time. */
  const loggedAt = useRef(0);

  const [state, dispatch] = useReducer(sessionReducer, entries, (es) =>
    initialSessionState(es.map((e) => e.plannedSeconds)),
  );
  const [clock, setClock] = useState(() => now().getTime());

  // While the timer runs, redraw once a second and let the reducer spot time-up.
  const running = state.timer.runningSince !== undefined;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const at = now().getTime();
      setClock(at);
      dispatch({ type: 'tick', at });
    }, 250);
    return () => clearInterval(id);
  }, [running, now]);

  // One optional click at time up, only when sound is turned on.
  useEffect(() => {
    if (state.phase === 'time-up' && readSoundOn()) playClick();
  }, [state.phase]);

  // Logging moves on by itself after 4 seconds; a nudge or note restarts it.
  useEffect(() => {
    if (state.phase !== 'logging') return;
    const id = setTimeout(() => dispatch({ type: 'advance' }), LOGGING_MS);
    return () => clearTimeout(id);
  }, [state.phase, state.index, holdKey]);

  const at = () => now().getTime();
  const entry = entries[state.index];
  const item = entry === undefined ? undefined : items.get(entry.itemId);
  /** The item as it was when the session loaded, for tempoStart. */
  const original = entry === undefined ? undefined : loadedItems.get(entry.itemId);
  const tempo = tempos.has(state.index) ? tempos.get(state.index) : original?.tempo;
  const canNudge =
    state.phase === 'ready' ||
    state.phase === 'playing' ||
    state.phase === 'time-up' ||
    state.phase === 'logging';

  /** Saves the entry and applies the logging rules to its item, straight away. */
  async function save(patch: SessionEntryPatch, atMs: number) {
    if (entry === undefined || item === undefined) return;
    const saved = await repositories.sessions.updateEntry(entry.id, patch);
    const next = await repositories.items.update(
      item.id,
      outcomePatch(original ?? item, saved, new Date(atMs)),
    );
    setItems((m) => new Map(m).set(next.id, next));
  }

  function log(outcome: Outcome) {
    if (entry === undefined || item === undefined) return;
    const atMs = at();
    loggedAt.current = atMs;
    dispatch({ type: 'log', outcome, at: atMs });
    setSuggestion(outcome === 'nailed' ? nailedSuggestion(tempo) : undefined);
    void save(
      {
        outcome,
        actualSeconds: actualSeconds(state.timer, atMs),
        key: item.currentKey,
        tempoStart: original?.tempo,
        tempoEnd: tempo,
      },
      atMs,
    );
  }

  function nudge(direction: 1 | -1) {
    if (!canNudge) return;
    const next = nudgeTempo(tempo, direction);
    setTempos((m) => new Map(m).set(state.index, next));
    if (state.phase === 'logging') {
      setHoldKey((k) => k + 1);
      if (state.outcome === 'nailed') setSuggestion(nailedSuggestion(next));
      void save({ tempoEnd: next }, loggedAt.current);
    }
  }
  function startItem() {
    dispatch({ type: 'start', at: at() });
  }

  function nextItemNow() {
    setSuggestion(undefined);
    dispatch({ type: 'next' });
  }

  function togglePause() {
    if (state.phase === 'paused') dispatch({ type: 'resume', at: at() });
    else dispatch({ type: 'pause', at: at() });
  }

  /** Keyboard and page-turner pedal (design bible, controls table). */
  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const target = e.target;
    if (
      target instanceof Element &&
      target.closest('input, textarea, select, [contenteditable="true"]')
    )
      return;
    const p = state.phase;
    const loggable = p === 'playing' || p === 'time-up';
    const logKey = LOG_KEYS.find((k) => k.shortcut === e.key);
    let handled = true;
    if (logKey !== undefined) {
      if (loggable) log(logKey.outcome);
    } else if (e.key === ' ') {
      if (p === 'ready') startItem();
      else if (p === 'up-next') nextItemNow();
      else togglePause();
    } else if (e.key === 'ArrowLeft') {
      nudge(-1);
    } else if (e.key === 'ArrowRight') {
      nudge(1);
    } else if (e.key === 'PageDown') {
      // Pedal right: Done, then on to the next item.
      if (loggable) {
        log('done');
        dispatch({ type: 'advance' });
      } else if (p === 'logging') dispatch({ type: 'advance' });
      else if (p === 'up-next') nextItemNow();
      else if (p === 'ready') startItem();
    } else if (e.key === 'PageUp') {
      // Pedal left: pause (and resume).
      togglePause();
    } else {
      handled = false;
    }
    if (handled) e.preventDefault();
  }

  // Keep the window listener pointed at this render's handler.
  const keyHandler = useRef(onKey);
  useEffect(() => {
    keyHandler.current = onKey;
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandler.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const nextEntry = entries[state.index + 1];
  const nextItem = nextEntry === undefined ? undefined : items.get(nextEntry.itemId);
  const readAt = running ? clock : at();
  const phase = state.phase === 'paused' ? (state.pausedFrom ?? 'ready') : state.phase;
  const showLogKeys = phase === 'playing' || phase === 'time-up' || phase === 'logging';

  return (
    <div className={`session session--${state.phase}`} data-phase={state.phase}>
      <header className="session__top">
        <span className="session__mode">
          {MODE_LABELS[session.mode]} · {session.lengthMinutes} min
        </span>
        <span className="session__progress">
          <span>
            Item {Math.min(state.index + 1, state.count)} of {state.count}
          </span>
          <span className="ticks" aria-hidden="true">
            {entries.map((e, i) => (
              <span
                key={e.id}
                className={`tick${i < state.index ? ' tick--done' : ''}${i === state.index ? ' tick--now' : ''}`}
              />
            ))}
          </span>
        </span>
        {state.phase === 'paused' ? (
          <button
            type="button"
            className="key"
            onClick={() => dispatch({ type: 'resume', at: at() })}
          >
            Resume
          </button>
        ) : (
          <button
            type="button"
            className="key"
            onClick={() => dispatch({ type: 'pause', at: at() })}
            disabled={
              state.phase !== 'ready' && state.phase !== 'playing' && state.phase !== 'time-up'
            }
          >
            Pause
          </button>
        )}
      </header>

      {state.phase === 'wrap-up' ? (
        <section className="session__main">
          <div className="sheet session__sheet">
            <h1 className="session__name">Session done</h1>
          </div>
        </section>
      ) : (
        <section className="session__main">
          <article className="sheet session__sheet" aria-label="Item">
            {item !== undefined && <StatusChip status={item.status} />}
            <h1 className="session__name">{item?.name}</h1>
            {item?.currentKey !== undefined && (
              <p className="session__key">Key {item.currentKey}</p>
            )}
            {item !== undefined && item.tags.length > 0 && (
              <p className="session__tags">{item.tags.join(' · ')}</p>
            )}
            {suggestion !== undefined ? (
              <p className="pencil-note">{suggestion}</p>
            ) : (
              item?.lastNote !== undefined && <p className="pencil-note">{item.lastNote}</p>
            )}
            {phase === 'up-next' && nextItem !== undefined && (
              <p className="session__upnext">
                <span className="label">Up next</span> {nextItem.name}
              </p>
            )}
          </article>

          <div className="session__readouts">
            <div className="readout">
              <span className="label">Time</span>
              <Timer timer={state.timer} at={readAt} paused={state.phase === 'paused'} />
            </div>
            <div className="readout">
              <span className="label">Tempo</span>
              <span className="tempo">
                <button
                  type="button"
                  className="key nudge"
                  onClick={() => nudge(-1)}
                  disabled={!canNudge}
                  aria-label="Tempo down 4"
                >
                  −
                </button>
                <span className="tempo__now">{tempo ?? '—'}</span>
                <button
                  type="button"
                  className="key nudge"
                  onClick={() => nudge(1)}
                  disabled={!canNudge}
                  aria-label="Tempo up 4"
                >
                  +
                </button>
                <span className="tempo__goal">
                  {item?.targetTempo === undefined ? 'bpm' : `/ ${item.targetTempo} goal`}
                </span>
                {atGoal(tempo, item?.targetTempo) && (
                  <span className="tempo__tick">
                    <span aria-hidden="true">✓</span>
                    <span className="visually-hidden">at goal</span>
                  </span>
                )}
              </span>
            </div>
          </div>
        </section>
      )}

      <footer className="session__actions" aria-label="Actions">
        {state.phase === 'wrap-up' && (
          <button type="button" className="key key--primary action" onClick={onExit}>
            Finish
          </button>
        )}
        {phase === 'ready' && (
          <button
            type="button"
            className="key key--primary action"
            onClick={startItem}
            disabled={state.phase === 'paused'}
          >
            Start item
          </button>
        )}
        {phase === 'up-next' && (
          <button type="button" className="key key--primary action" onClick={nextItemNow}>
            Next item
          </button>
        )}
        {showLogKeys &&
          LOG_KEYS.map((k) => (
            <button
              key={k.outcome}
              type="button"
              className={`key action action--log${k.outcome === 'done' && phase === 'playing' ? ' key--primary' : ''}${state.outcome === k.outcome ? ' action--down' : ''}`}
              aria-pressed={phase === 'logging' ? state.outcome === k.outcome : undefined}
              disabled={state.phase === 'paused' || phase === 'logging'}
              onClick={() => log(k.outcome)}
            >
              {k.label}
            </button>
          ))}
      </footer>
    </div>
  );
}
