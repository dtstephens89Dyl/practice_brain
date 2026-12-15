import {
  BREAK_MESSAGE,
  BREAK_SECONDS,
  FROM_MEMORY_LABEL,
  LADDER_DOWN,
  LADDER_UP,
  MODE_LABELS,
  TENSION_REMINDER,
  WARM_UP_PERCENT,
  breakAfterIndex,
  hadTension,
  isScaleKey,
  warmUpTempo,
  NOTE_MAX_LENGTH,
  actualSeconds,
  atGoal,
  firstUnloggedIndex,
  tempoHistory,
  SCROLL_SPEED,
  chartSeconds,
  cleanTempo,
  cleanSpotNote,
  initialSessionState,
  nailedSuggestion,
  nudgeTempo,
  outcomePatch,
  sessionReducer,
  stepScrollSpeed,
  type Item,
  type Outcome,
  type Session,
  type SessionEntry,
  type SessionEntryPatch,
} from "@practice-brain/core";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { useServices } from "../../app/AppContext";
import { useWakeLock } from "../../app/wakeLock";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Sparkline } from "../../components/Sparkline";
import { ItemScore } from "../../notation/ItemScore";
import { SessionChart } from "../../chart/SessionChart";
import { StatusChip } from "../../components/StatusChip";
import { playClick, readSoundOn } from "../../app/sound";
import { Timer } from "./Timer";
import { WrapUp } from "./WrapUp";
import { keyLabel } from "../labels";
import { formatClock } from "./format";

export const LOG_KEYS: { outcome: Outcome; label: string; shortcut: string }[] =
  [
    { outcome: "nailed", label: "Nailed it", shortcut: "1" },
    { outcome: "done", label: "Done", shortcut: "2" },
    { outcome: "struggled", label: "Struggled", shortcut: "3" },
    { outcome: "skipped", label: "Skip", shortcut: "4" },
  ];

/** What the sheet shows below the item's lines (CHD-2). */
type SheetView = "score" | "chart" | "none";

/** How far ↑ and ↓ scroll an open score (NOT-9). */
export const SCORE_SCROLL_PX = 160;

/** NOT-12: the Focus key's words, on the sheet's row and in the Focus bar. */
export const FOCUS_LABEL = "Focus";
export const EXIT_FOCUS_LABEL = "Exit focus";

/** NOT-12: asks for browser fullscreen; false when it's missing or refused. */
async function enterFullscreen(): Promise<boolean> {
  const root = document.documentElement;
  if (typeof root.requestFullscreen !== "function") return false;
  try {
    await root.requestFullscreen();
    return true;
  } catch {
    return false;
  }
}

function leaveFullscreen(): void {
  if (
    typeof document.exitFullscreen === "function" &&
    document.fullscreenElement
  )
    void document.exitFullscreen().catch(() => {});
}

/** How long the Logging state stays before moving on by itself. */
export const LOGGING_MS = 4000;

interface Loaded {
  session: Session;
  entries: SessionEntry[];
  items: Map<string, Item>;
  /** Every entry as the session opened, for the tempo sparkline (fixed while playing). */
  history: SessionEntry[];
}

export function SessionScreen({
  sessionId,
  onExit,
  wrapUp = false,
}: {
  sessionId: string;
  onExit: () => void;
  /** Open straight at the wrap-up, for a session ended from Home. */
  wrapUp?: boolean;
}) {
  const { repositories } = useServices();
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      const session = await repositories.sessions.get(sessionId);
      const entries = await repositories.sessions.listEntries(sessionId);
      const items = await repositories.items.list({ includeDeleted: true });
      const history = await repositories.sessions.listAllEntries();
      if (live && session !== undefined) {
        setLoaded({
          session,
          entries,
          items: new Map(items.map((i) => [i.id, i])),
          history,
        });
      }
    })();
    return () => {
      live = false;
    };
  }, [repositories, sessionId]);

  if (loaded === null) return null;
  return <RunningSession {...loaded} onExit={onExit} wrapUp={wrapUp} />;
}

function RunningSession({
  session,
  entries,
  items: loadedItems,
  history,
  onExit,
  wrapUp,
}: Loaded & { onExit: () => void; wrapUp: boolean }) {
  const { now, repositories } = useServices();
  const [items, setItems] = useState(loadedItems);
  /** The pencil suggestion after Nailed it, shown until the next item. */
  const [suggestion, setSuggestion] = useState<string>();
  /** Nudged tempos, by entry index. */
  const [tempos, setTempos] = useState<ReadonlyMap<number, number>>(new Map());
  /** Bumped by a nudge or note while Logging, to restart the 4-second hold. */
  const [holdKey, setHoldKey] = useState(0);
  /** Pencil notes written this session, by entry index. */
  const [notes, setNotes] = useState<ReadonlyMap<number, string>>(new Map());
  /** The open note field's text; undefined when the field is closed. */
  const [noteDraft, setNoteDraftState] = useState<string>();
  /** The same draft, read by Enter / blur so a cancelled field never saves. */
  const noteRef = useRef<string | undefined>(undefined);
  const setNoteDraft = (text: string | undefined) => {
    noteRef.current = text;
    setNoteDraftState(text);
  };
  const noteOpen = noteDraft !== undefined;
  /** Saves still in flight, so the wrap-up counts the last entry. */
  const pending = useRef(new Set<Promise<unknown>>());
  const saved = useCallback(async () => {
    await Promise.all(pending.current);
  }, []);
  const track = (p: Promise<unknown>) => {
    pending.current.add(p);
    void p.finally(() => pending.current.delete(p));
  };
  /** The "End session" confirmation is open. */
  const [confirmEnd, setConfirmEnd] = useState(false);
  /**
   * What is open on the sheet: the score, the chord chart (CHD-2) or neither.
   * Unset means the item's default: its chart when it has one, else nothing.
   */
  const [shown, setShown] = useState<SheetView>();
  /**
   * NOT-12: Focus is open: the sheet fills the window above one slim bar. The
   * same flag drives real fullscreen and the full-window fallback.
   */
  const [focusAsked, setFocusAsked] = useState(false);
  /** The Focus bar's slot the open sheet moves its controls into. */
  const [focusHost, setFocusHost] = useState<HTMLElement | null>(null);
  /** The break's timer moves on by itself: this render's Focus check for the next item. */
  const keepFocusForNext = useRef(() => {});
  /** CHD-5: the entry whose chart is autoscrolling, if any. */
  const [scrollingEntry, setScrollingEntry] = useState<number>();
  /** When the current entry was logged, so later saves keep that time. */
  const loggedAt = useRef(0);
  /** Entries marked Tension this session, by entry index (GEN-6). */
  const [tensions, setTensions] = useState<ReadonlySet<number>>(new Set());
  /** When the mid-session break started (epoch ms), or 'done' once it's over. */
  const [breakAt, setBreakAt] = useState<number | "done">();
  /** Entries whose from-memory score was shown with Peek, by index (SES-11). */
  const [peeks, setPeeks] = useState<ReadonlySet<number>>(new Set());

  // A resumed session picks up in Ready at its first unlogged entry.
  const [state, dispatch] = useReducer(sessionReducer, entries, (es) =>
    initialSessionState(
      es.map((e) => e.plannedSeconds),
      wrapUp ? es.length : firstUnloggedIndex(es),
    ),
  );
  const [clock, setClock] = useState(() => now().getTime());

  // Keep the screen on while the session runs; let it sleep when paused or done.
  useWakeLock(state.phase !== "paused" && state.phase !== "wrap-up");

  // While the timer runs, redraw once a second and let the reducer spot time-up.
  const running = state.timer.runningSince !== undefined;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const at = now().getTime();
      setClock(at);
      dispatch({ type: "tick", at });
    }, 250);
    return () => clearInterval(id);
  }, [running, now]);

  // One optional click at time up, only when sound is turned on.
  useEffect(() => {
    if (state.phase === "time-up" && readSoundOn()) playClick();
  }, [state.phase]);

  // Logging moves on by itself after 4 seconds; a nudge or note restarts it,
  // and it waits while the note field is open.
  useEffect(() => {
    if (state.phase !== "logging" || noteOpen) return;
    const id = setTimeout(() => dispatch({ type: "advance" }), LOGGING_MS);
    return () => clearTimeout(id);
  }, [state.phase, state.index, holdKey, noteOpen]);

  const at = () => now().getTime();
  const entry = entries[state.index];
  const item = entry === undefined ? undefined : items.get(entry.itemId);
  /** The item as it was when the session loaded, for tempoStart. */
  const original =
    entry === undefined ? undefined : loadedItems.get(entry.itemId);
  /** GEN-6: a warm-up is planned at 70% of the item's tempo. */
  const warmUp = entry?.warmUp === true;
  const plannedTempo = warmUp ? warmUpTempo(original?.tempo) : original?.tempo;
  const tempo = tempos.has(state.index)
    ? tempos.get(state.index)
    : plannedTempo;
  /** The item was marked Tension the last time it was played (GEN-6). */
  const tense = item !== undefined && hadTension(history, item.id, session.id);
  const clean = item === undefined ? undefined : cleanTempo(history, item.id);
  /** NOT-8: one of this item's spots was marked Known since it was last played. */
  const spotNote = item === undefined ? undefined : cleanSpotNote(item);
  /** GEN-6: one break after the middle item of a 45- or 60-minute session. */
  const onBreak =
    state.phase === "up-next" &&
    breakAt !== "done" &&
    state.index === breakAfterIndex(session.lengthMinutes, state.count);

  // The break counts down 2 minutes, then moves on by itself.
  useEffect(() => {
    if (!onBreak) return;
    const startedAt = typeof breakAt === "number" ? breakAt : now().getTime();
    const id = setInterval(() => {
      const t = now().getTime();
      setClock(t);
      if (breakAt === undefined) setBreakAt(startedAt);
      if (t - startedAt >= BREAK_SECONDS * 1000) {
        setBreakAt("done");
        setSuggestion(undefined);
        setNoteDraft(undefined);
        setShown(undefined);
        keepFocusForNext.current();
        dispatch({ type: "next" });
      }
    }, 250);
    return () => clearInterval(id);
  }, [onBreak, breakAt, now]);
  /**
   * The key this entry is played in: the key a Setup key filter chose (GEN-10),
   * else the item's key when the session loaded, so a rotating item (GEN-7)
   * keeps showing it after logging moves the item on.
   */
  const entryKey = entry?.key ?? original?.currentKey;
  /** The focus this entry is played with: the item's focus when the session loaded. */
  const focus = original?.focus;
  const canNudge =
    state.phase === "ready" ||
    state.phase === "playing" ||
    state.phase === "time-up" ||
    state.phase === "logging";

  /** Saves the entry and applies the logging rules to its item, straight away. */
  function save(patch: SessionEntryPatch, atMs: number) {
    track(saveNow(patch, atMs));
  }

  async function saveNow(patch: SessionEntryPatch, atMs: number) {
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
    dispatch({ type: "log", outcome, at: atMs });
    setSuggestion(
      outcome === "nailed"
        ? nailedSuggestion(tempo, { tension: tense })
        : undefined,
    );
    save(
      {
        outcome,
        actualSeconds: actualSeconds(state.timer, atMs),
        key: entryKey,
        tempoStart: plannedTempo,
        tempoEnd: tempo,
        ...(focus === undefined ? {} : { focus }),
      },
      atMs,
    );
  }

  function nudge(direction: 1 | -1) {
    if (!canNudge) return;
    const next = nudgeTempo(tempo, direction);
    setTempos((m) => new Map(m).set(state.index, next));
    if (state.phase === "logging") {
      setHoldKey((k) => k + 1);
      if (state.outcome === "nailed")
        setSuggestion(nailedSuggestion(next, { tension: tense }));
      save({ tempoEnd: next }, loggedAt.current);
    }
  }
  const canNote = entry !== undefined && state.phase !== "wrap-up";
  /** The item's score (typed alphaTex or an attached file), if it has one. */
  /** A generated scale is drawn in the entry's key, not the key saved on the score (GEN-7). */
  const score =
    item?.score?.kind === "generated-scale" &&
    entryKey !== undefined &&
    isScaleKey(entryKey)
      ? { ...item.score, key: entryKey }
      : item?.score;
  /** CHD-2: a song's chord chart, if it has one. */
  const chart = item?.chart?.source;
  /** SES-11: a from-memory item hides its score (and chart) until Peek. */
  const hidden =
    (score !== undefined || chart !== undefined) &&
    item?.fromMemory === true &&
    !peeks.has(state.index);
  /** The chart shows first; S and C switch (CHD-2). */
  const view: SheetView = hidden
    ? "none"
    : (shown ??
      (chart !== undefined
        ? "chart"
        : // NOT-12: Focus carries on into the next item's score.
          focusAsked && score !== undefined
          ? "score"
          : "none"));
  const scoreOpen = view === "score" && score !== undefined;
  const chartOpen = view === "chart" && chart !== undefined;
  /** NOT-9: with the score or chart open, the sheet's other lines make room for it. */
  const scoreMode = scoreOpen || chartOpen;
  /**
   * NOT-12: Focus shows only while there is a sheet to fill the window with.
   * Nothing open, the break and the wrap-up give the four zones back.
   */
  const canFocus = scoreMode && state.phase !== "wrap-up" && !onBreak;
  // The break and the wrap-up end Focus, in the overlay as in fullscreen.
  if (focusAsked && (onBreak || state.phase === "wrap-up")) setFocusAsked(false);
  const focusOn = focusAsked && canFocus;
  const sheetFocus = { on: focusOn, host: focusHost };

  function openFocus() {
    if (!canFocus) return;
    setFocusAsked(true);
    // Fullscreen on the whole app, so the bar and keys stay inside it. If the
    // browser has no Fullscreen API or refuses, Focus covers the window anyway.
    void enterFullscreen();
  }

  function closeFocus() {
    setFocusAsked(false);
    leaveFullscreen();
  }

  // Leaving browser fullscreen some other way (its own Esc, a gesture) closes Focus.
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setFocusAsked(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Focus closing by itself (nothing open, the break, the wrap-up) leaves
  // fullscreen too, so the four zones never show inside it.
  useEffect(() => {
    if (!focusOn) leaveFullscreen();
  }, [focusOn]);

  // Leaving the session never leaves the browser in fullscreen.
  useEffect(() => leaveFullscreen, []);
  function toggleView(next: "score" | "chart") {
    if (hidden || (next === "score" ? score : chart) === undefined) return;
    setScrollingEntry(undefined);
    setShown(view === next ? "none" : next);
  }
  /**
   * CHD-5: autoscroll runs for one entry while its chart is open and the item
   * is ready or playing. Logging and moving on end it; pausing clears it.
   */
  const scrolling =
    chartOpen &&
    scrollingEntry === state.index &&
    (state.phase === "ready" ||
      state.phase === "playing" ||
      state.phase === "time-up");
  function toggleAutoscroll() {
    if (!chartOpen) return;
    setScrollingEntry(scrolling ? undefined : state.index);
  }
  const toggles = focusOn ? undefined : (
    <>
      {chart !== undefined && (
        <button
          type="button"
          className="key key--quiet session__score-toggle"
          aria-pressed={chartOpen}
          onClick={() => toggleView("chart")}
        >
          Chart
        </button>
      )}
      {score !== undefined && (
        <button
          type="button"
          className="key key--quiet session__score-toggle"
          aria-pressed={scoreOpen}
          onClick={() => toggleView("score")}
        >
          Score
        </button>
      )}
      {scoreMode && canFocus && (
        <button
          type="button"
          className="key key--quiet session__focus-key"
          onClick={openFocus}
        >
          {FOCUS_LABEL}
        </button>
      )}
    </>
  );

  function openNote() {
    if (!canNote) return;
    setNoteDraft(notes.get(state.index) ?? "");
  }

  function closeNote() {
    setNoteDraft(undefined);
    if (state.phase === "logging") setHoldKey((k) => k + 1);
  }

  /** Saves the note on the entry and makes it the item's last note. */
  function saveNote() {
    if (noteRef.current === undefined) return;
    const text = noteRef.current.trim().slice(0, NOTE_MAX_LENGTH);
    closeNote();
    if (text === "" || entry === undefined || item === undefined) return;
    setNotes((m) => new Map(m).set(state.index, text));
    track(
      (async () => {
        await repositories.sessions.updateEntry(entry.id, { note: text });
        const next = await repositories.items.update(item.id, {
          lastNote: text,
        });
        setItems((m) => new Map(m).set(next.id, next));
      })(),
    );
  }

  /** GEN-6: marks (or unmarks) the entry as played with tension. */
  function toggleTension() {
    if (entry === undefined) return;
    const on = !tensions.has(state.index);
    setTensions((set) => {
      const next = new Set(set);
      if (on) next.add(state.index);
      else next.delete(state.index);
      return next;
    });
    if (state.phase === "logging") setHoldKey((k) => k + 1);
    track(
      repositories.sessions.updateEntry(entry.id, {
        tension: on ? true : undefined,
      }),
    );
  }

  /** SES-11: shows the score for the rest of the entry and marks it peeked. */
  function peek() {
    if (!hidden || entry === undefined || state.phase === "wrap-up" || onBreak)
      return;
    setPeeks((set) => new Set(set).add(state.index));
    setShown(chart !== undefined ? "chart" : "score");
    track(repositories.sessions.updateEntry(entry.id, { peeked: true }));
  }

  /** CHD-4: a tapped diagram's voicing is remembered on the song. */
  function chooseVoicing(chord: string, voicing: number) {
    const chart = item?.chart;
    if (item === undefined || chart === undefined) return;
    const next = {
      ...chart,
      voicings: { ...chart.voicings, [chord]: voicing },
    };
    setItems((m) => new Map(m).set(item.id, { ...item, chart: next }));
    track(repositories.items.update(item.id, { chart: next }));
  }

  /** CHD-5: "," and "." step the autoscroll speed, remembered on the song. */
  function stepSpeed(direction: 1 | -1) {
    const chart = item?.chart;
    if (item === undefined || chart === undefined) return;
    const next = {
      ...chart,
      scrollSpeed: stepScrollSpeed(chart.scrollSpeed, direction),
    };
    setItems((m) => new Map(m).set(item.id, { ...item, chart: next }));
    track(repositories.items.update(item.id, { chart: next }));
  }

  /** SES-9: the note becomes the item's focus from its next entry on. */
  function noteToFocus() {
    const text = notes.get(state.index);
    if (text === undefined || item === undefined) return;
    track(
      (async () => {
        const next = await repositories.items.update(item.id, { focus: text });
        setItems((m) => new Map(m).set(next.id, next));
      })(),
    );
  }

  async function finish() {
    await saved();
    if (session.status === "in-progress") {
      await repositories.sessions.update(session.id, {
        status: "completed",
        endedAt: now().toISOString(),
      });
    }
    onExit();
  }

  function startItem() {
    dispatch({ type: "start", at: at() });
  }

  /** NOT-12: Focus carries on only into an item with a score or chart to show. */
  function keepFocusFor(index: number) {
    const next = entries[index];
    const nextItem = next === undefined ? undefined : items.get(next.itemId);
    const sheet =
      nextItem !== undefined &&
      (nextItem.chart !== undefined || nextItem.score !== undefined) &&
      nextItem.fromMemory !== true;
    if (!sheet) setFocusAsked(false);
  }

  function nextItemNow() {
    keepFocusFor(state.index + 1);
    if (onBreak) setBreakAt("done");
    setSuggestion(undefined);
    setNoteDraft(undefined);
    setShown(undefined);
    dispatch({ type: "next" });
  }

  function pause() {
    setScrollingEntry(undefined);
    dispatch({ type: "pause", at: at() });
  }

  function togglePause() {
    if (state.phase === "paused") dispatch({ type: "resume", at: at() });
    else pause();
  }

  /** Keyboard and page-turner pedal (design bible, controls table). */
  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey || confirmEnd) return;
    const target = e.target;
    if (
      target instanceof Element &&
      target.closest('input, textarea, select, [contenteditable="true"]')
    )
      return;
    const p = state.phase;
    const loggable = p === "playing" || p === "time-up";
    const logKey = LOG_KEYS.find((k) => k.shortcut === e.key);
    let handled = true;
    if (logKey !== undefined) {
      if (loggable) log(logKey.outcome);
    } else if (e.key === " ") {
      if (p === "ready") startItem();
      else if (p === "up-next") nextItemNow();
      else togglePause();
    } else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && chartOpen) {
      // CHD-2: ↑ and ↓ turn a page of an open chart.
      const name = e.key === "ArrowDown" ? "Next page" : "Previous page";
      document
        .querySelector<HTMLButtonElement>(
          `.session button[aria-label="${name}"]`,
        )
        ?.click();
    } else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && scoreOpen) {
      // NOT-9: ↑ and ↓ scroll an open score inside its own area.
      const area = document.querySelector(".session__score .score__viewport");
      if (area !== null)
        area.scrollTop +=
          e.key === "ArrowDown" ? SCORE_SCROLL_PX : -SCORE_SCROLL_PX;
    } else if ((e.key === "-" || e.key === "+" || e.key === "=") && scoreMode) {
      // NOT-10: "−" and "+" press the score row's zoom keys (notation or PDF).
      const name = e.key === "-" ? "Zoom out" : "Zoom in";
      document
        .querySelector<HTMLButtonElement>(
          `.session button[aria-label="${name}"]`,
        )
        ?.click();
    } else if (e.key === "ArrowLeft") {
      nudge(-1);
    } else if (e.key === "ArrowRight") {
      nudge(1);
    } else if (e.key === "PageDown") {
      // Pedal right: Done, then on to the next item.
      if (loggable) {
        log("done");
        dispatch({ type: "advance" });
      } else if (p === "logging") dispatch({ type: "advance" });
      else if (p === "up-next") nextItemNow();
      else if (p === "ready") startItem();
    } else if (e.key === "PageUp") {
      // Pedal left: pause (and resume).
      togglePause();
    } else if (e.key === "n" || e.key === "N") {
      openNote();
    } else if (e.key === "p" || e.key === "P") {
      peek();
    } else if ((e.key === "d" || e.key === "D") && chartOpen) {
      // CHD-4: D shows or hides the chord diagrams.
      document
        .querySelector<HTMLButtonElement>(".session .chart__diagrams-toggle")
        ?.click();
    } else if ((e.key === "a" || e.key === "A") && chartOpen) {
      // CHD-5: A starts and stops autoscroll; "," and "." step its speed.
      toggleAutoscroll();
    } else if ((e.key === "," || e.key === ".") && scrolling) {
      stepSpeed(e.key === "," ? -1 : 1);
    } else if (e.key === "f" || e.key === "F") {
      // NOT-12: F opens Focus and closes it again.
      if (focusOn) closeFocus();
      else openFocus();
    } else if (e.key === "Escape" && focusOn) {
      closeFocus();
    } else if (e.key === "c" || e.key === "C") {
      toggleView("chart");
    } else if (e.key === "s" || e.key === "S") {
      toggleView("score");
    } else {
      handled = false;
    }
    if (handled) e.preventDefault();
  }

  // Keep the window listener pointed at this render's handler. Layout effects
  // run as the screen commits, so a key pressed the moment it appears (or right
  // after a state change) is never missed or sent to a stale handler.
  const keyHandler = useRef(onKey);
  useLayoutEffect(() => {
    keyHandler.current = onKey;
    keepFocusForNext.current = () => keepFocusFor(state.index + 1);
  });
  useLayoutEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandler.current(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const nextEntry = entries[state.index + 1];
  const nextItem =
    nextEntry === undefined ? undefined : items.get(nextEntry.itemId);
  const readAt = running ? clock : at();
  const phase =
    state.phase === "paused" ? (state.pausedFrom ?? "ready") : state.phase;
  const breakLeftMs = Math.max(
    0,
    BREAK_SECONDS * 1000 -
      (typeof breakAt === "number" ? Math.max(0, clock - breakAt) : 0),
  );
  const showLogKeys =
    phase === "playing" || phase === "time-up" || phase === "logging";

  return (
    <div
      className={`session session--${state.phase}${focusOn ? " session--focus" : ""}`}
      data-phase={state.phase}
    >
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
                className={`tick${i < state.index ? " tick--done" : ""}${i === state.index ? " tick--now" : ""}`}
              />
            ))}
          </span>
        </span>
        <span className="session__controls">
          {state.phase !== "wrap-up" && (
            <button
              type="button"
              className="key key--quiet"
              onClick={() => setConfirmEnd(true)}
            >
              End session
            </button>
          )}
          {state.phase === "paused" ? (
            <button
              type="button"
              className="key"
              onClick={() => dispatch({ type: "resume", at: at() })}
            >
              Resume
            </button>
          ) : (
            state.phase !== "wrap-up" && (
              <button
                type="button"
                className="key"
                onClick={pause}
                disabled={
                  state.phase !== "ready" &&
                  state.phase !== "playing" &&
                  state.phase !== "time-up"
                }
              >
                Pause
              </button>
            )
          )}
        </span>
      </header>
      {confirmEnd && (
        <ConfirmDialog
          message="End the session here? Items you haven't played stay unplayed."
          confirmLabel="End session"
          onCancel={() => setConfirmEnd(false)}
          onConfirm={() => {
            setConfirmEnd(false);
            setNoteDraft(undefined);
            dispatch({ type: "end", at: at() });
          }}
        />
      )}

      {state.phase === "wrap-up" ? (
        <section className="session__main">
          <div className="sheet session__sheet session__sheet--wrapup">
            <WrapUp session={session} saved={saved} />
          </div>
        </section>
      ) : onBreak ? (
        <section className="session__main">
          <article
            className="sheet session__sheet session__break"
            aria-label="Break"
          >
            <h1 className="session__name">{BREAK_MESSAGE}</h1>
            {nextItem !== undefined && (
              <p className="session__upnext">
                <span className="label">Up next</span> {nextItem.name}
              </p>
            )}
          </article>
          <div className="session__readouts">
            <div className="readout">
              <span className="label">Break</span>
              <span className="timer" role="timer" aria-live="off">
                {formatClock(breakLeftMs)}
              </span>
            </div>
          </div>
        </section>
      ) : (
        <section className="session__main">
          <article
            className={`sheet session__sheet${scoreMode ? " session__sheet--score" : ""}`}
            aria-label="Item"
          >
            {/* The item's lines; one compact row while the score is open (NOT-9). */}
            <div className="session__head">
              {item !== undefined && <StatusChip status={item.status} />}
              <h1 className="session__name">{item?.name}</h1>
              {warmUp && (
                <p className="session__warmup label">
                  Warm-up · {WARM_UP_PERCENT}%
                </p>
              )}
              {focus !== undefined && <p className="session__focus">{focus}</p>}
              {item !== undefined && entryKey !== undefined && (
                <p className="session__key">Key {keyLabel(item, entryKey)}</p>
              )}
              {!scoreMode && item !== undefined && item.tags.length > 0 && (
                <p className="session__tags">{item.tags.join(" · ")}</p>
              )}
            </div>
            {noteOpen ? (
              <input
                className="pencil-note pencil-note__field"
                aria-label="Pencil note"
                value={noteDraft}
                maxLength={NOTE_MAX_LENGTH}
                autoFocus
                onChange={(e) =>
                  setNoteDraft(e.target.value.slice(0, NOTE_MAX_LENGTH))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    saveNote();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    closeNote();
                  }
                }}
                onBlur={saveNote}
              />
            ) : scoreMode ? null : notes.has(state.index) ? (
              <p className="pencil-note">{notes.get(state.index)}</p>
            ) : suggestion !== undefined ? (
              <p className="pencil-note">{suggestion}</p>
            ) : tense ? (
              <p className="pencil-note">{TENSION_REMINDER}</p>
            ) : spotNote !== undefined ? (
              <p className="pencil-note">{spotNote}</p>
            ) : (
              item?.lastNote !== undefined && (
                <p className="pencil-note">{item.lastNote}</p>
              )
            )}
            {canNote && !noteOpen && !scoreMode && (
              <button
                type="button"
                className="link session__add-note"
                onClick={openNote}
              >
                {notes.has(state.index) ? "Edit note" : "+ note"}
              </button>
            )}
            {canNote && !noteOpen && !scoreMode && notes.has(state.index) && (
              <button
                type="button"
                className="link session__add-note"
                disabled={item?.focus === notes.get(state.index)}
                onClick={noteToFocus}
              >
                {item?.focus === notes.get(state.index)
                  ? "Next focus set"
                  : "Use as next focus"}
              </button>
            )}
            {canNote && !noteOpen && !scoreMode && (
              <button
                type="button"
                className="link session__add-note"
                aria-pressed={tensions.has(state.index)}
                onClick={toggleTension}
              >
                Tension
              </button>
            )}
            {hidden && (
              <p className="session__memory">
                <span className="label">{FROM_MEMORY_LABEL}</span>
                <button type="button" className="key key--quiet" onClick={peek}>
                  Peek
                </button>
              </p>
            )}
            {!hidden &&
              !scoreMode &&
              (score !== undefined || chart !== undefined) && (
                <div className="session__toggles">{toggles}</div>
              )}
            {chartOpen && (
              <div className="session__score session__chart">
                <SessionChart
                  key={state.index}
                  source={chart}
                  label={`Chart for ${item?.name ?? "this item"}`}
                  controls={toggles}
                  // CHD-3: in the key this entry is played in, with the song's capo.
                  play={{
                    key: entryKey,
                    capo: item?.chart?.capo,
                    tonality: item?.tonality,
                  }}
                  voicings={item?.chart?.voicings}
                  onVoicing={chooseVoicing}
                  focus={sheetFocus}
                  autoscroll={{
                    on: scrolling,
                    onToggle: toggleAutoscroll,
                    seconds: chartSeconds(chart, item?.chart?.durationSeconds),
                    speed: item?.chart?.scrollSpeed ?? SCROLL_SPEED.normal,
                    onSpeed: stepSpeed,
                  }}
                />
              </div>
            )}
            {scoreOpen && (
              <div className="session__score">
                <ItemScore
                  key={state.index}
                  score={score}
                  label={`Score for ${item?.name ?? "this item"}`}
                  // Plays only when asked, at the current (nudged) tempo; logging stops it.
                  playback={{ tempo, allowed: state.phase !== "logging" }}
                  // The toggle stays where it was, on one row with Play.
                  controls={toggles}
                  // NOT-7: a spot shows and loops only its bars.
                  bars={item?.bars}
                  focus={sheetFocus}
                />
              </div>
            )}
            {phase === "up-next" && nextItem !== undefined && (
              <p className="session__upnext">
                <span className="label">Up next</span> {nextItem.name}
              </p>
            )}
          </article>

          {/* NOT-12: in Focus the bar carries the timer and tempo. */}
          {!focusOn && (
            <div className="session__readouts">
              <div className="readout">
                <span className="label">Time</span>
                <Timer
                  timer={state.timer}
                  at={readAt}
                  paused={state.phase === "paused"}
                />
              </div>
              <div className="readout">
                <span className="label">Tempo</span>
                <span className="tempo">
                  <button
                    type="button"
                    className="key nudge"
                    onClick={() => nudge(-1)}
                    disabled={!canNudge}
                  >
                    Miss −{LADDER_DOWN}
                  </button>
                  <span className="tempo__now">{tempo ?? "—"}</span>
                  <button
                    type="button"
                    className="key nudge"
                    onClick={() => nudge(1)}
                    disabled={!canNudge}
                  >
                    Clean +{LADDER_UP}
                  </button>
                  <span className="tempo__goal">
                    {item?.targetTempo === undefined
                      ? "bpm"
                      : `/ ${item.targetTempo} goal`}
                  </span>
                  {/* SES-12: tense last time, so Clean still works but the readout says hold. */}
                  {tense && <span className="tempo__hold">Hold</span>}
                  {atGoal(tempo, item?.targetTempo) && (
                    <span className="tempo__tick">
                      <span aria-hidden="true">✓</span>
                      <span className="visually-hidden">at goal</span>
                    </span>
                  )}
                </span>
                {clean !== undefined && (
                  <span className="tempo__clean">Clean {clean}</span>
                )}
                {item !== undefined && (
                  <Sparkline
                    points={tempoHistory(history, item.id)}
                    today={new Date(readAt)}
                  />
                )}
              </div>
            </div>
          )}
        </section>
      )}

      <footer className="session__actions" aria-label="Actions">
        {focusOn && (
          <>
            <button
              type="button"
              className="key key--quiet focus-bar__exit"
              aria-label={EXIT_FOCUS_LABEL}
              onClick={closeFocus}
            >
              Exit<span className="focus-bar__exit-more"> focus</span>
            </button>
            <span className="focus-bar__item">
              <span className="focus-bar__name">{item?.name}</span>
              {item !== undefined && entryKey !== undefined && (
                <span className="focus-bar__key">
                  {keyLabel(item, entryKey)}
                </span>
              )}
            </span>
            <span className="focus-bar__timer">
              <Timer
                timer={state.timer}
                at={readAt}
                paused={state.phase === "paused"}
              />
            </span>
            <span className="focus-bar__tempo">
              {phase === "logging" && (
                <button
                  type="button"
                  className="key nudge"
                  aria-label={`Miss −${LADDER_DOWN}`}
                  onClick={() => nudge(-1)}
                  disabled={!canNudge}
                >
                  −{LADDER_DOWN}
                </button>
              )}
              <span className="focus-bar__bpm">
                {tempo ?? "—"}
                <span className="focus-bar__unit"> bpm</span>
              </span>
              {phase === "logging" && (
                <button
                  type="button"
                  className="key nudge"
                  aria-label={`Clean +${LADDER_UP}`}
                  onClick={() => nudge(1)}
                  disabled={!canNudge}
                >
                  +{LADDER_UP}
                </button>
              )}
            </span>
          </>
        )}
        {/* The open sheet's own controls move here while Focus is open. */}
        <span
          ref={setFocusHost}
          className="focus-bar__sheet"
          hidden={!focusOn}
        />
        {state.phase === "wrap-up" && (
          <button
            type="button"
            className="key key--primary action"
            onClick={() => void finish()}
          >
            Save and finish
          </button>
        )}
        {phase === "ready" && (
          <button
            type="button"
            className="key key--primary action"
            onClick={startItem}
            disabled={state.phase === "paused"}
          >
            Start item
          </button>
        )}
        {phase === "up-next" && (
          <button
            type="button"
            className="key key--primary action"
            onClick={nextItemNow}
          >
            {onBreak ? "Skip break" : "Next item"}
          </button>
        )}
        {showLogKeys &&
          LOG_KEYS.map((k) => (
            <button
              key={k.outcome}
              type="button"
              className={`key action action--log${k.outcome === "done" && phase === "playing" ? " key--primary" : ""}${state.outcome === k.outcome ? " action--down" : ""}`}
              aria-pressed={
                phase === "logging" ? state.outcome === k.outcome : undefined
              }
              disabled={state.phase === "paused" || phase === "logging"}
              onClick={() => log(k.outcome)}
            >
              {k.label}
            </button>
          ))}
      </footer>
    </div>
  );
}
