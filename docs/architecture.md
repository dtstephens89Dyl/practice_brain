# Architecture

_Approved stack, 2026-11-29. Change it only with Dylan's agreement, and record the change here._

## Stack

| Concern | Choice | Why |
| --- | --- | --- |
| Language | TypeScript (strict) everywhere | One language for web, core logic and a later mobile app. Types guard the session maths. |
| Web app | React + Vite, installable PWA (`vite-plugin-pwa`) | Fast, simple, opens full screen and works offline. React skills carry over to React Native. |
| Shared logic | `packages/core`, plain TypeScript, no UI and no browser APIs | The library model, session generator and progress maths are reused unchanged by a future Expo app. |
| Storage | IndexedDB through Dexie, behind one repository module | Local-first, no server, no login. Supabase can replace or sync it later. |
| Styling | Hand-written CSS with CSS variables for design tokens | Paper texture, ruled lines and two themes render faithfully. Tokens map to React Native styles later. |
| Notation | alphaTab (fallback: VexFlow) | Notation + tab, Guitar Pro / MusicXML import, alphaTex, playback with tempo and cursor. |
| Tests | Vitest (+ React Testing Library) for unit and component tests, Playwright for end-to-end | The generator is the heart of the app and gets the most tests. |
| Hosting | Vercel or Netlify, free tier | Static site, no backend. |
| Later | Expo (React Native) for mobile; Supabase for accounts, Postgres and file storage | Not built in the MVP. |

Not used: Next.js, any backend server, Tailwind or other utility CSS frameworks.

## Repository layout

```
practice_brain/
├─ CLAUDE.md                 # read first by every coding session
├─ docs/                     # product brief, design bible, architecture, user stories
├─ packages/
│  └─ core/                  # plain TS: types, generator, rules, KPIs. No React, no Dexie, no DOM.
│     ├─ src/
│     └─ test/
└─ apps/
   └─ web/                   # React + Vite PWA
      ├─ src/
      │  ├─ data/            # the repository module (Dexie). The ONLY code that touches IndexedDB.
      │  ├─ screens/         # Home, Library, ItemEditor, SessionSetup, Session, WrapUp
      │  ├─ components/      # design-bible components (ItemSheet, StatusChip, Timer, ActionKey…)
      │  ├─ notation/        # alphaTab wrapper
      │  └─ styles/          # tokens.css, themes, fonts
      └─ e2e/                # Playwright specs
```

Use npm workspaces. `apps/web` depends on `@practice-brain/core`.

## Backend-ready rules (non-negotiable)

1. **One storage layer.** Screens and hooks call the repository interface (`ItemRepository`, `SessionRepository`), never Dexie or IndexedDB directly. A Supabase version later is a second implementation of the same interface.
2. **Server-ready IDs and timestamps.** Every record has `id` (UUID v4 from `crypto.randomUUID()`), `createdAt` and `updatedAt` (ISO 8601 UTC strings). Every write sets `updatedAt`. Deletes are soft: set `deletedAt`, and repositories hide deleted records by default.
3. **Simple tables.** Three tables (`items`, `sessions`, `sessionEntries`) that map one to one onto Postgres. No nested arrays of records; plain arrays of strings (keys, tags) are fine. Score files are stored as blobs in a separate `scoreFiles` table keyed by item id, ready to move to Supabase Storage.

Later sync rule: last write wins, compared on `updatedAt`. Repositories make `updatedAt` strictly increase on every write (at least 1 ms after the previous value), so two quick writes never tie.

Where it lives: the interfaces (`ItemRepository`, `SessionRepository`) and an in-memory implementation are in `packages/core/src/repository.ts` and `memory-repository.ts`, with the clock and UUID generator injected. The Dexie implementation is in `apps/web/src/data/`. Both pass the same contract suite (`apps/web/src/data/repository-contract.ts`); a Supabase implementation must pass it too.

## Data model

Types live in `packages/core/src/model.ts`.

```ts
type UUID = string;
type ISODate = string; // ISO 8601 UTC

type ItemType = 'scale' | 'song' | 'lick' | 'exercise';
type ItemStatus = 'known' | 'learning';

interface Item {
  id: UUID;
  name: string;              // "A Dorian, position 5"
  type: ItemType;
  status: ItemStatus;
  keys: string[];            // keys this item is practised in, e.g. ["A", "Bb", "F#"]; may be empty. Stored ASCII, picker order (LIB-6)
  currentKey?: string;       // key for the next session; one of keys when keys is non-empty
  tonality?: 'major' | 'minor'; // songs only (LIB-7); the editor requires it for songs, shown after the key: "E minor"
  tempo?: number;            // current working bpm, 20–400
  targetTempo?: number;      // goal bpm; expected for Learning items
  genre?: string;            // one style, first letter capitalised (LIB-9); suggestions are used genres, then GENRES in core
  tags: string[];            // technique tags, lowercase, trimmed, no repeats (LIB-8); presets are TECHNIQUE_TAGS in core
  focus?: string;            // one specific target, ≤ 80 chars (SES-9); shown under the name in a session
  lastNote?: string;         // latest pencil note, ≤ 60 chars
  score?: ScoreRef;          // optional notation attachment
  chart?: { source: string; capo?: number; voicings?: Record<string, number>; scrollSpeed?: number; durationSeconds?: number }; // songs only: a chord chart as ChordPro (CHD-1) beside any score; capo 0 = none, unset = the chart's {capo} (CHD-3); diagram voicing per chord name (CHD-4); scrollSpeed (percent, 50–200, unset 100) and durationSeconds (song length typed in the editor) for autoscroll (CHD-5)
  intervalDays?: number;     // review interval (GEN-8); unset = 7 Known, 2 Learning
  dueAt?: ISODate;           // next review date (GEN-8); unset = lastPlayedAt + interval, or now
  rotateKeys?: boolean;      // move to the next key after each play (GEN-7); unset = on for scales
  fromMemory?: boolean;      // hide the score in sessions until Peek (SES-11); dropped without a score
  parentId?: UUID;           // a problem spot's parent item (NOT-6)
  bars?: { start: number; end: number }; // a spot's bars of the parent's score, 1-based, inclusive
  cleanSpots?: { start: number; end: number }[]; // spots marked Known since this item was last logged (NOT-8)
  lastPlayedAt?: ISODate;    // set when an entry is logged with any outcome except 'skipped'
  statusChangedAt?: ISODate; // when status last changed (for Learning → Known KPI)
  createdAt: ISODate;
  updatedAt: ISODate;
  deletedAt?: ISODate;
}

type ScoreRef =
  | { kind: 'alphatex'; source: string }
  | { kind: 'file'; fileId: UUID; fileName: string; format: 'gp' | 'gpx' | 'gp3' | 'gp4' | 'gp5' | 'musicxml' | 'mxl' }
  | { kind: 'pdf'; fileId: UUID; fileName: string }   // NOT-10: pages as images, no playback
  | { kind: 'generated-scale'; scale: string; key: string; position: number };

type SessionMode = 'just-play' | 'practice' | 'challenge';
type SessionStatus = 'in-progress' | 'completed' | 'abandoned';

interface Session {
  id: UUID;
  mode: SessionMode;
  lengthMinutes: 15 | 30 | 45 | 60;
  seed: number;              // RNG seed used to build the list (reproducible)
  status: SessionStatus;
  startedAt: ISODate;
  endedAt?: ISODate;
  reflection?: { better?: string; next?: string }; // two-line wrap-up (SES-10), each ≤ 80 chars
  createdAt: ISODate;
  updatedAt: ISODate;
  deletedAt?: ISODate;
}

type Outcome = 'nailed' | 'done' | 'struggled' | 'skipped';

interface SessionEntry {
  id: UUID;
  sessionId: UUID;
  itemId: UUID;
  position: number;          // 0-based order in the session
  plannedSeconds: number;
  actualSeconds?: number;    // includes overtime
  outcome?: Outcome;         // undefined until logged
  key?: string;              // key played
  tempoStart?: number;       // item tempo when the entry began
  tempoEnd?: number;         // tempo after the ladder: Clean +4 (LADDER_UP), Miss −8 (LADDER_DOWN), 20–400 (SES-12)
  note?: string;             // pencil note written during this entry
  focus?: string;            // the item's focus when this entry was played (SES-9)
  warmUp?: boolean;          // the Known warm-up at position 0 (GEN-6)
  tension?: boolean;         // marked Tension on the note sheet (GEN-6)
  peeked?: boolean;          // a from-memory score was shown with Peek (SES-11)
  createdAt: ISODate;
  updatedAt: ISODate;
  deletedAt?: ISODate;
}
```

## Session generator spec

Lives in `packages/core/src/generator.ts` as a pure function. All randomness comes from a seeded RNG passed in, and "now" is passed in, so tests are deterministic.

```ts
generateSession(input: {
  items: Item[];             // non-deleted library
  mode: SessionMode;
  lengthMinutes: 15 | 30 | 45 | 60;
  now: Date;
  seed: number;
  slotMinutes?: number;      // default 5
  lastOutcomes?: Map<UUID, Outcome>; // each item's most recent logged outcome, from latestOutcomes(entries)
}): {
  entries: { itemId: UUID; plannedSeconds: number }[];
  requested: { known: number; learning: number };
  actual: { known: number; learning: number };
  shortfall?: { status: ItemStatus; available: number }; // set when a pool ran short
}
```

Rules:

1. **Slots.** `slots = floor(lengthMinutes / slotMinutes)`. With the default 5 minutes: 15 → 3, 30 → 6, 45 → 9, 60 → 12. Each entry gets `slotMinutes * 60` seconds.
2. **Split.** `learning = round(slots × learningShare)`, `known = slots − learning`. Shares: Just Play 0, Practice 0.4, Challenge 0.8. Round half up. Example: Practice at 30 min gives 6 slots, 4 known and 2 learning. **Mix (GEN-9) has no split:** every slot is drawn from the whole library with rule 6 (due first, then weighted), `actual` counts the Known and Learning items drawn, and rule 7's Known warm-up still opens when any Known item was drawn. A library smaller than the slots gives a shorter session.
3. **Shortfall.** If a pool has fewer items than its slots, use all of that pool and fill the gap from the other pool. Report `shortfall` and the `actual` split. Exception: Just Play never adds Learning items, so it returns fewer entries when Known items run out. `shortfallMessage(result, mode)` gives the Setup screen's copy for it.
4. **Filters (GEN-10).** Setup's optional Genre, Technique and Key chip rows list only values used in the library (`filterChoices`). An item matches a row if it has any chosen value, and must match every row that has a choice (`matchesFilters`); no choices means the whole library. Only matching items go into the pools below, so the mode split applies to them, and too few matches gives a shorter session with "Only 3 items match your filters." With a key filter, each entry is played in the first chosen key its item has (`GeneratedEntry.key`, saved as the entry's `key`), and a generated scale is drawn in that key. Filters are remembered with mode and length, and saved on the session (`filters`).
5. **No repeats.** An item appears at most once per session. If the whole library is smaller than `slots`, return every eligible item.
6. **Due first, then weighted (GEN-8).** Each pool is filled in this order:
   - **Review dates.** Every item has an interval (`intervalDays`; unset = 7 days for Known, 2 for Learning) and is due at `dueAt` (unset = `lastPlayedAt` + interval; never played = due now). See `review.ts`.
   - **Due items first.** Every due item (`dueAt ≤ now`) in the pool is picked before any other, most overdue first by `overdueRatio` = days overdue ÷ interval, until the pool's slots are full. Ties break by the seed.
   - **Then a weighted draw** of the rest, without replacement: `days = whole days since lastPlayedAt`, or 30 if never played, capped at 30; `weight = 1 + days`; ×1.5 if the item's most recent logged outcome was `struggled`.
   - **Rest after today.** A Learning item already played today (same calendar day as `now`) is left out, unless the pool would run short without it; then it fills the last slots by weighted draw.
   - The item's last outcome is not stored on the item: the caller passes `lastOutcomes`, built with `latestOutcomes(entries)` (latest by `updatedAt`).
7. **Order.** If there is at least one Known item in the session, position 0 is a Known item (warm-up, `warmUp: true` on the entry). The rest are shuffled with the same seeded RNG.
   - **Warm-up tempo (GEN-6):** the warm-up is played at `warmUpTempo(tempo)` = 70% of the item's tempo, rounded, never below 40. The session screen shows "Warm-up · 70%".
   - **Break (GEN-6):** a 45 or 60 minute session gets one 2-minute break after entry `breakAfterIndex(length, count)` = `floor((count − 1) / 2)`. It is not an entry and adds no practice time. "Skip break" (Space or Page Down) moves on early.
8. **Determinism.** The same input and seed always produce the same output. Reshuffle = same input with a new seed.
9. **Empty library.** Returns zero entries and the UI shows an empty state.

## Logging rules (core)

`applyOutcome(item, entry, now)` in `packages/core/src/logging.ts` returns the updated item:

- `nailed`, `done`, `struggled`: set `lastPlayedAt = now`; set the review interval (Nailed doubles it, capped at 60 days; Done keeps it; Struggled sets 1 day) and `dueAt = now + interval` (GEN-8); set `tempo = entry.tempoEnd` when present, except that a warm-up never lowers the stored tempo (it only raises it when nudged above); set `currentKey` when the entry has a key: the key played, or for a rotating item (`rotatesKeys`: `rotateKeys`, on by default for scales) with two or more keys, the key after it in the item's list, wrapping round (GEN-7); set `lastNote` when the entry has a note.
- `skipped`: change nothing except `lastNote` if a note was written. Skipping does not count as playing.
- `nailed` on an item with a tempo: the wrap-up suggests `tempo + 4` for next time ("Clean at 112. Try 116 next time."). It is a suggestion, not an automatic change. When the item's last logged entry before this session was marked `tension` (`hadTension`), no suggestion is offered and the note zone shows "Last time: tension. Stay loose." instead of the last note.

## Progress rules (core)

In `packages/core/src/progress.ts`, pure functions over items, sessions and entries:

- **Sessions this week:** completed sessions with `startedAt` in the current ISO week (Monday start, local time), one box per day.
- **Clean tempo (PRG-5):** the highest `tempoEnd` of an item's entries logged `nailed` (`cleanTempo`). It has none until one exists. Done, Struggled and Skipped entries never raise it. The session screen shows it as "Clean 112" (22 px) under the working tempo, the sparkline rings clean points, and the KPI dashboard's top tempo is the clean tempo.
- **Tempo gain for a Learning item over a period:** its clean tempo at the end of the period minus its clean tempo before the period. Items with no clean tempo before the period don't count.
- **Ready to mark Known:** a Learning item with a target tempo that was logged `nailed` with `tempoEnd ≥ targetTempo` in 3 different sessions.
- **Practice time (PRG-6, `practiceTime.ts`):** the sum of `actualSeconds`, overtime included, over entries logged with any outcome except `skipped`. Breaks and unplayed entries add nothing. Home's This week tile shows it this ISO week and all time ("2 h 5 min this week", "42 h 10 min practised"; minutes only under an hour).
- **Milestones (PRG-7):** 10, 25, 50 and 100 hours, then every 100 hours. The wrap-up shows one pencil line ("100 hours practised.") when the session's logged time takes the total past one, worked out from the total before the session (other sessions' entries logged up to its last entry) and after it, so each shows once. A session passing two shows the higher. No badge, sound, animation or Home banner.
- **Progress tab (PRG-8, `progressTable.ts`):** % of goal = clean tempo (or the working tempo before any Nailed rep) ÷ target, as a whole percent capped at 100 (`percentOfGoal`). The headline averages it over Learning items with a target ("Learning items at 78% of goal"). The table lists every live item with a tempo (name, status, working, top (clean), target, % of goal, sparkline), sorted by % of goal lowest first (items with no goal last) or by name, and filters by type.
- **Type breakdown (PRG-9, `typeBreakdown.ts`):** one Progress card per type (Songs, Scales, Licks, Exercises) with Known and Learning counts over live items and time practised this calendar month (local time, PRG-6's rule; a deleted item's time still counts for its type). The Songs card adds "From memory: 5 of 8" (`fromMemoryCount`) when any song is set to play from memory.
- **Learning → Known moves:** items whose `status` is `known` and whose `statusChangedAt` is within the period.
- **Library balance:** counts of Known, Learning and due items (GEN-8).

## Session state machine (core)

`sessionReducer(state, event)` in `packages/core/src/session.ts` drives the session screen. Phases: `ready`, `playing`, `time-up`, `logging`, `up-next`, `paused`, `wrap-up`. Events that touch the clock carry their own timestamp (`at`, epoch ms), and the item timer is stored as time already run plus the start of the current stretch, so the countdown is computed from timestamps and stays right when the tab is in the background. Pause remembers the phase it came from and resume returns to it. The screen schedules the 4-second Logging hold and the once-a-second redraw; the reducer only decides transitions.

## Resume rules (core)

In `packages/core/src/resume.ts`. When the app opens, `findResumable(sessions, now)` ends every in-progress session that started more than 12 hours ago and returns the latest remaining one, with the index of its first unlogged entry (`firstUnloggedIndex`). Ending early, from Home or automatically, uses `endStatus`: `completed` if any entry has an outcome, else `abandoned`, and sets `endedAt`.

## Wrap-up (core)

`wrapUpSummary({ entries, allEntries, items, now })` in `packages/core/src/wrapup.ts` builds the wrap-up from logged entries only (skipped and unplayed entries add no minutes): whole minutes played, tempo changes per item ("A Dorian 108 → 112 ▲4"), the Nailed it suggestions, items ready to mark Known (`isReadyToMarkKnown` in `progress.ts`), and up to 5 due items the next session will favour, most overdue first ("Due next", GEN-8). The web app holds a screen wake lock (`apps/web/src/app/wakeLock.ts`) while a session runs, releases it on pause and at wrap-up, and asks again when the tab becomes visible.

## Offline and updates (web)

`vite-plugin-pwa` (generateSW) precaches the built app, fonts and icons, so after one visit the app opens offline; all data is already local in IndexedDB. The manifest makes it installable as a standalone window. Updates use the `prompt` strategy: when a new version is waiting, `apps/web/src/app/updates.ts` applies it (reloading the page) only while the app is on Home with no session open, so it never reloads mid-session.

## Notation (web)

alphaTab is loaded only through `apps/web/src/notation/alphatab.ts` (a dynamic import, so it stays out of the main bundle; tests mock that module). `ScoreView` renders alphaTex as notation above tab with colours read from the theme tokens, and `LazyScoreView` wraps it in `React.lazy`. The `@coderline/alphatab-vite` plugin copies alphaTab's fonts to `/font/`. alphaTex errors are shown as the first error diagnostic with its line (`notation/scoreError.ts`).

Score files (NOT-2): the Score tab accepts `.gp`, `.gpx`, `.gp3`, `.gp4`, `.gp5`, `.musicxml`, `.xml` and compressed MusicXML `.mxl` up to 10 MB (the picker's accept list, `SCORE_FILE_ACCEPT`, also names the MusicXML MIME types) (`validateScoreFile` in core `scoreFiles.ts`). The file's bytes are stored as a `Uint8Array` in `scoreFiles` (`ScoreFileRepository`), and the item links to it with `{ kind: 'file', fileId, fileName, format, track? }`. A file and typed alphaTex are alternatives: while a file is attached the alphaTex box is hidden. For a multi-track file the editor offers a track picker (track names come from alphaTab's `scoreLoaded`), and the chosen 0-based `track` is saved on the link. Removing the score, or replacing the file, soft-deletes the old `scoreFiles` record and empties its bytes. Removing an item keeps its file, so Undo brings the score back. `notation/ItemScore` renders any saved `ScoreRef`, reading file bytes from the repository.

Generated scales (NOT-3): core `scales.ts` spells a scale in a key (letter by letter, so F major has B flat, never A sharp) and fingers one octave, root to root, up and back down, on a standard-tuned guitar. Scales: Major, Natural minor, Dorian, Mixolydian, Harmonic minor, Major and Minor pentatonic, Blues. Keys: the 17 common root names (C, C#, Db … B). Positions: CAGED 1–5 for every scale, and three notes per string 1–7 for seven-note scales. Position 1 starts on the root on the low E string. CAGED position p is a five-fret window starting on scale degree round((p − 1) · n / 5) on the low E (for a pentatonic, the five boxes in turn); each pitch is played once, on the lowest string that has it. Three-per-string position p starts on degree p and puts three notes on each string. If a shape would need a fret below the nut it moves up an octave, so every fret is 0–24. `scaleTex` writes it as eighth notes in bars of 4/4 (rests fill the last bar), with a title, the position as subtitle and the key signature of the parent seven-note scale. Scale items get a "Generate a scale" picker on the Score tab (key defaults to the item's current or first key); the saved link is `{ kind: 'generated-scale', scale, key, position, system? }` (no `system` means CAGED), and changing the key regenerates the notation.

Backups (FND-6): Settings has "Export backup" and "Import backup". Export reads every record from all four tables, soft-deleted ones included, through `repositories.backup.exportAll()`, and core's `toBackup` writes a `BackupV1` file (`format: 'practice-brain-backup'`, `version: 1`, `exportedAt`, the four tables, score bytes as base64) named `practice-brain-backup-YYYY-MM-DD.json`. Import parses the JSON with core's pure `parseBackup`, which refuses anything that isn't a backup or comes from a newer version, shows what it holds ("42 items, 118 sessions, 6 score files", live records), and after a confirm calls `repositories.backup.replaceAll()`, which clears and rewrites all four tables in one transaction, keeping ids and timestamps. The date of the last export is kept in `localStorage` on this device ("Last exported 12 Nov" or "Never exported").

Rotating keys (GEN-7): a session entry is played in the item's key when the session opened (`entry.key`), and a generated scale score is drawn in that key rather than the key saved on the score. The editor's "Rotate keys" checkbox sits beside Current key.

Problem spots (NOT-6, `spots.ts`): a saved item with an alphaTex or file score offers "Make a spot" on its Score tab, with Start bar and End bar pickers that dragging across bars on the score also fills (`ScoreView`'s `onBars`, from alphaTab's beat mouse events). `makeSpot(parent, bars)` gives a Learning item of the parent's type named "Song name · bars 9–12", with `parentId`, `bars`, the parent's keys, current key, tonality, genre, tags, score and target, and a tempo 20% below the parent's. The library lists spots under their parent (`nestSpots`). Removing a parent with spots asks whether to remove them too; Undo restores everything removed. A score file stays stored while any item (a spot) still links to it.

In a session (NOT-7) a spot's score draws only its bars (alphaTab `display.startBar` and `barCount`), and Play loops them (`playbackRange` from the bars' start ticks, `isLooping`) at the spot's tempo until Stop or a log. The generator treats spots as ordinary items in their status pool.

Back into context (NOT-8): a spot ready to mark Known (PRG-5's rule) shows on the wrap-up as "Bars 9–12 are clean at goal. Play them in the full song next time." (`spotCleanLine`) with Mark Known. Marking a spot Known anywhere (`markItemKnown` in `apps/web/src/app/markKnown.ts`) adds its bars to the parent's `cleanSpots`; the parent's next session shows "Spot clean: bars 9–12" in its note zone, and logging the parent with any outcome except Skipped clears it, so it shows once.

From memory (SES-11): the Score tab offers "Play from memory" once the item has a score. In a session such an item's score area says "From memory" with a Peek key (P); Peek shows the score for the rest of the entry and marks the entry `peeked`. `fromMemoryCount(items, entries)` in core gives "From memory: 5 of 8" for the Progress tab (PRG-9): items set to from memory, and those whose latest played entry (skips ignored) was Nailed or Done without a peek.

Importing scores (NOT-5): "Import scores" in the Library takes several `.gp`, `.gpx`, `.gp3`, `.gp4`, `.gp5`, `.musicxml`, `.xml` and `.mxl` files at once. Each file is checked with `validateScoreFile` (type, 10 MB), then read with alphaTab's `ScoreLoader` (`notation/readScore.ts`, mocked in tests) for its title and tempo. A readable file becomes a Learning song (`importedSong`: named after the score's title, else the file name without its extension; tempo from the score when it is 20–400) with the file stored in `scoreFiles` and linked on track 1. Files that fail are skipped, and `importSummary` reports "Imported 4 songs. Skipped 1: notes.pdf (That file type isn't supported)."

Key names (LIB-6): core `keys.ts` exports `KEYS` (the 17 roots above, in picker order), `formatKey(key)` (ASCII to ♯/♭ for display: `Bb` → `B♭`) and `parseKey(text)` (any case, ASCII or symbols, to one of `KEYS`; undefined for anything else, e.g. `H`, `Cb`). Keys are stored as ASCII and always shown through `formatKey`. `normalizeItem` reads typed MVP keys through `parseKey`, keeping names that are not keys as typed; the editor flags those with "Not a key: H" until removed. A new scale starts with `SCALE_DEFAULT_KEYS` (C, D♭, D, E♭, E, F, F♯, G, A♭, A, B♭, B), also when a new item is switched to Scale with no keys; its current key is the first, C, unless another is picked (LIB-10). Existing items keep their keys.

Playback (NOT-4): `ScoreView` takes `playback: { tempo, allowed }` and then shows Play / Stop. alphaTab runs its synthesizer with the bundled Sonivox sound font (`/soundfont/sonivox.sf3`, precached by the service worker so it plays offline) and a cursor that follows the notes. The score sits in its own scroll area (`.score__viewport`, alphaTab's `scrollElement`, `scrollMode: 'Continuous'`), so a long score scrolls there and the page never does (NOT-9). Zoom is alphaTab's `display.scale` (75–150%, `notation/zoom.ts`, remembered in localStorage). Speed is `playbackSpeed(itemTempo, scoreTempo)` in core: item tempo over the score's own tempo (alphaTex defaults to 120), clamped to 0.25–4, and full speed when either is unknown. A tempo nudge changes the speed while it plays. Nothing plays until Play is pressed. In a session the score uses the item's current (nudged) tempo, logging the item stops playback and disables Play, and the score is remounted per item so moving on always stops it. Editor previews play at the tempo typed on Details. alphaTab's lazy loading is off: scores here are short and are drawn whole.

PDF scores (NOT-10): the Score tab also takes `.pdf` up to 10 MB (`validateScoreFile` returns `format: 'pdf'`; `SCORE_FILE_ACCEPT` adds `.pdf` and `application/pdf`). Before a PDF is kept, the editor opens it with pdf.js (`canOpenPdf` in `notation/pdf.ts`); if that fails it says "That PDF couldn't be opened" and nothing is saved. The bytes go into `scoreFiles` with `format: 'pdf'`, and the item links to them with `{ kind: 'pdf', fileId, fileName }` (no track, no format). Removing or replacing it follows NOT-2 (soft delete, kept for Undo), and backups carry it like any score file. "Import scores" (NOT-5) still skips PDFs (`validateImportFile`, `SCORE_IMPORT_ACCEPT`). pdf.js (`pdfjs-dist`, pinned) is loaded only through `notation/pdf.ts` (a dynamic import, mocked in tests), with its worker from the build and the standard fonts served at `/pdfjs/standard_fonts/`; the service worker precaches both (`mjs`, `pfb`, `ttf`), so PDFs open offline. pdf.js ignores permission flags, so copy-protected PDFs (owner password, empty user password, as Finale exports) draw normally. `notation/PdfView` draws every page to a canvas, one under another, at the score area's width times the NOT-9 zoom (device pixel ratio capped at 2), redrawing when the area's width or the zoom changes. The pages sit in the same `.score__viewport` as notation, so ↑ / ↓ scroll them and the page never scrolls; above 100% the area also scrolls sideways. A PDF has no Play, cursor, transposition or spots; the score row says "PDF: no playback". In a session, "−" and "+" (or "=") on the keyboard press the score row's zoom keys, for notation and PDFs alike.

Chord charts (CHD-1, core `chart.ts`): a song can hold a chord chart beside its score, stored as ChordPro text in `item.chart.source` (no new table; backups carry it). The editor's Chart tab (songs only) has a text box and a live preview (`chart/ChartView`). Pasted text goes through `toChordPro`: ChordPro (any directive line or inline `[Chord]`) is kept as it is, and chords-over-words text is converted by `fromChordsOverWords`: a chord line followed by a line of words becomes one line with each chord before the letter it sat above (chords past the end of the words follow them), chord-only lines keep their chords bracketed in place, `[Verse 1]`-style labels open sections (`chorus` unless it says "pre", `bridge`, else `verse`, with the label kept), and "Capo 2" / "Key: G" lines become `{capo}` / `{key}`. `parseChart` reads title (t), artist, key, capo (1–24), tempo, duration (`3:45` or seconds), comment (c), start/end of verse, chorus and bridge (sov/eov, soc/eoc, sob/eob) and `{chorus}`; other directives are kept in the text, listed in `unknownDirectives` and ignored. Lines it can't read (a chord missing `]`, a directive missing `}`, an end without its start) are reported as "Line 12: …", and the rest still draws. `normalizeItem` keeps a chart on songs only and drops an empty one. Chords show with ♯/♭ on the root and bass (`formatChord`). No chart ships with the app and nothing is fetched: charts are pasted or typed by the player.

Chart in a session (CHD-2, `chart/SessionChart.tsx`): a song with a chart opens it in the score area; with a score too, C and S switch (the sheet's `SheetView` is `'chart' | 'score' | 'none'`, unset meaning the item's default: its chart, else nothing). A from-memory song hides both until Peek, which opens the chart if there is one. The chart area uses CSS columns (`columns: 480px`, `column-fill: auto`) inside a fixed-height viewport with `overflow: hidden`, so content flows into columns and then pages to the right; ↑ / ↓ press Previous / Next page, which set `scrollLeft` to page × (width + column gap). The page count is measured from `scrollWidth`. A resize or zoom reflows the columns and turns to the page that holds the first line of the page last turned to (page 1 if none). Zoom is remembered under `practice-brain:chart-zoom`. `parseChart` gives `{chorus}` lines the chords of the last chorus before them (`chords`).

Focus (NOT-12, `screens/session/SessionScreen.tsx`): a `focusAsked` flag in the session's React state; Focus shows while it is set and a score or chart is open (not at the break or wrap-up). Opening calls `requestFullscreen()` on `document.documentElement`, ignoring a missing API or refusal, and a `fullscreenchange` with no fullscreen element clears the flag; either way the root gets `session--focus`, and CSS turns the four zones into the full-window sheet and slim bar. The sheet is not remounted: `ItemScore`, `ScoreView`, `PdfView` and `SessionChart` take `focus: { on, host }`, and `SheetControls` portals their controls row into the bar's slot while it is on. `useSheetZoom` (`notation/zoom.ts`) keeps the sheet's zoom (75–150%, its own key) and Focus's (75–200%, `practice-brain:focus-zoom`) apart. Moving on clears the flag when the next item has no score or chart (or is from memory). No core change.

Transpose and capo (CHD-3, core `chart.ts`): `viewChart(source, { key, capo, tonality })` gives the chart as played. The written key is the chart's `{key}` root, else its first chord's root. `key` is the key that should sound: the entry's key in a session (so key rotation, GEN-7, and key filters, GEN-10, move the chart with no extra rule); the editor preview passes none and shows the chart as written. The capo is the item's `chart.capo`, else the chart's `{capo}`, else 0. The chords show the shapes fingered: they move from the written key to `key − capo` (`transposeChord`, which keeps suffixes and moves slash bass notes) and are spelled for that shapes key (`usesFlats`: any key named with a flat, F major, and D, G, C and F minor; otherwise sharps). The shapes key takes the usual name of its pitch (D♭, F♯, A♭ in major; C♯, G♯ in minor) unless the sounding key uses flats. A chart already in the shapes key is shown exactly as written. `capoLine` gives "Capo 2 · shapes in G, sounds in A" (without a key, "sounds in" is the written key plus the capo).

Chord diagrams (CHD-4): core `chordShapes.ts` is a checked subset of chords-db 0.5.1 (MIT; its licence is kept in the file's header), vendored as data, so there is no runtime dependency: 11 qualities (major, minor, 7, maj7, m7, sus2, sus4, add9, dim, aug, m7♭5) in all 12 keys, up to two voicings each, frets absolute (-1 muted, 0 open) on standard tuning, with barre frets. A unit test checks that every voicing sounds only its chord's notes, root included. `chordDiagram(chord)` reads a symbol (common spellings: `m`/`min`/`-`, `maj7`/`M7`/`Δ`, `sus`, `°`, `+`, `ø`…) to its shapes; a slash chord uses its chord's shapes and names the bass; a chord outside the data has no shapes ("No diagram"). `chartChords(chart)` lists the chords a chart uses once each, in order of first use; the session passes the transposed chart, so diagrams show the shapes fingered. `chart/ChordStrip` draws them as SVG (`chart/ChordDiagram`, `currentColor` from the theme) at the start of the chart's first page, inside the paged columns so none is cut off. "Diagrams" (D) shows or hides them, remembered on this device (`practice-brain:chart-diagrams`). A chord with two voicings is a key: tapping it shows the next, saved on the item as `chart.voicings[chord]`.

Autoscroll (CHD-5): core `chartSeconds(source, typed?)` is how long a chart scrolls for: its `{duration}`, else `chart.durationSeconds` (the editor's "Song length", `3:30` or seconds, via `parseDuration`), else `DEFAULT_CHART_SECONDS` (210). `scrollSpeed({ chartHeight, viewHeight, durationSeconds, speed })` is pixels a second: the height still hidden below the window over the duration, times `speed`/100, so the last line comes into view as the song ends; a chart that fits doesn't move. `stepScrollSpeed` moves the speed 10% a step between 50 and 200, saved as `chart.scrollSpeed`. In the session, `SessionScreen` keeps which entry is autoscrolling; it runs only while the chart is open and the item is ready, playing or at time up, so logging and moving on end it, and pausing clears it. `SessionChart` turns the paged columns into one column (`chart__viewport--scroll`) from the first line of the page in view, then glides `scrollTop` with `requestAnimationFrame` (a page turned by hand moves where it carries on from), or with reduced motion turns a page each time gliding would have covered one.

Importing charts (CHD-6): "Import scores" also takes `.cho`, `.chopro`, `.chordpro` and `.txt` (`CHART_IMPORT_ACCEPT`, `isChartFile`), in the same pick as score files, up to 10 MB each. Core `importedChartSong(text, fileName)` makes a Learning song with `chart.source` (ChordPro kept as it is; `.txt` goes through `toChordPro`, so chords over words is converted), named from `{title}` else the file name without its extension, with `{tempo}` when it is 20–400, and with a `{key}` as the song's key and tonality: the key it sounds in, so `{key: G}` with `{capo: 2}` gives A. An empty file is skipped as "That file has no chart in it"; the summary is the same `importSummary`.
