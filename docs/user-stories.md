# User Stories (MVP)

Each story has acceptance criteria in Given / When / Then form and named test cases. A story is done when every acceptance criterion holds and every named test exists and passes.

- **Specs it relies on:** [architecture.md](architecture.md) (data model, generator, logging and progress rules) and [design-bible.md](design-bible.md) (look, layout, states, copy).
- **Test levels:** **Unit** = Vitest in `packages/core/test/`. **Component** = Vitest + React Testing Library in `apps/web/src/**/*.test.tsx`. **E2E** = Playwright in `apps/web/e2e/`.
- **Test names** are the exact `it(...)` strings to use, so a story's coverage can be checked by searching for them.
- **Persona:** "I" is Dylan, practising at home with the laptop on a music stand.

## Epics

| Epic | Label | Stories |
| --- | --- | --- |
| Foundation | `epic:foundation` | FND-1 to FND-4 |
| Practice library | `epic:library` | LIB-1 to LIB-5 |
| Session generator | `epic:generator` | GEN-1 to GEN-5 |
| In-session view | `epic:session` | SES-1 to SES-8 |
| Progress KPIs | `epic:progress` | PRG-1 to PRG-4 |
| Notation and tab | `epic:notation` | NOT-1 to NOT-4 |

## Suggested build order

Core logic first, because it is pure TypeScript, fast to test and everything else depends on it. Then the screens in the order Dylan will use them.

1. **FND-1** Workspace scaffold
2. **FND-2** Data model and repository
3. **GEN-2, GEN-3, GEN-4** Split, weighting and shortfall (core only)
4. **FND-3** Design tokens and themes
5. **LIB-1 to LIB-5** Library
6. **GEN-1, GEN-5** Session setup screen and preview
7. **SES-1 to SES-8** In-session view (SES-1 and SES-2 first)
8. **PRG-1 to PRG-4** Progress
9. **FND-4** Installable and offline
10. **NOT-1 to NOT-4** Notation and tab

After step 7 the app is usable for real practice. Try it at the music stand before starting step 8.

---

## Epic: Foundation

### FND-1 Workspace scaffold

As the builder, I want the monorepo, tooling and CI in place, so that every later story starts from a working, tested base.

**Acceptance criteria**
- Given a fresh clone, when I run `npm install` then `npm test`, then Vitest runs for `packages/core` and `apps/web` and passes.
- Given a fresh clone, when I run `npm run dev`, then the web app opens at localhost with a placeholder Home screen.
- Given any push or pull request, when GitHub Actions runs, then it type-checks, lints and runs unit and component tests.
- Given `packages/core`, when anything in it imports React, Dexie or a DOM API, then lint fails.
- TypeScript runs in strict mode in both packages.

**Tests**
- Unit: `core package builds and exports its public API`
- Component: `Home renders the app title`
- CI: workflow `ci.yml` runs `typecheck`, `lint`, `test`.

### FND-2 Data model and repository module

As the builder, I want one repository module with server-ready records, so that adding Supabase later means a new implementation, not a rewrite.

**Acceptance criteria**
- Given the types in `architecture.md`, when they are defined in `packages/core/src/model.ts`, then `apps/web` imports them from core and defines none of its own.
- Given a new item, when the repository creates it, then it has a UUID `id`, and `createdAt` and `updatedAt` set to now.
- Given an existing item, when it is updated, then `updatedAt` changes and `createdAt` does not.
- Given an item, when it is deleted, then `deletedAt` is set, the record stays in IndexedDB, and `list()` no longer returns it.
- Given the Dexie database, when it opens, then it has exactly the tables `items`, `sessions`, `sessionEntries` and `scoreFiles`.
- Given any screen or hook, when it needs data, then it goes through `ItemRepository` / `SessionRepository`. No file outside `apps/web/src/data/` imports Dexie (enforced by lint).
- The repository has an in-memory implementation for tests, behind the same interface.

**Tests**
- Unit: `create assigns a uuid and timestamps`
- Unit: `update bumps updatedAt but keeps createdAt`
- Unit: `delete is soft and hides the record from list`
- Unit: `in-memory and Dexie repositories pass the same contract suite` (run with `fake-indexeddb`)
- Unit: `session entries are listed by session in position order`

### FND-3 Design tokens and themes

As Dylan, I want the Paper and Stage themes and the notebook type, so that the app looks right from the first screen.

**Acceptance criteria**
- Given `styles/tokens.css`, then it defines every colour token in the design bible (`--paper`, `--sheet`, `--rule`, `--ink`, `--ink-soft`, `--pencil`, `--known`, `--learning`, `--alert`) for both themes, plus the spacing scale, corners and offset shadow.
- ~~Given my system is in dark mode, when I open the app, then the Stage theme is used; otherwise Paper.~~ Replaced by FND-5: one "Dark mode" switch, off by default, that ignores the system setting.
- ~~Given the theme toggle in settings, when I pick Paper or Stage, then that choice overrides the system setting and is remembered.~~ Replaced by FND-5.
- Given any page, then the background shows ruled lines every 32 px in `--rule` on `--paper`.
- Fonts Fraunces, IBM Plex Mono, IBM Plex Sans and Caveat load and are self-hosted so they work offline.
- Given `prefers-reduced-motion`, then transitions are cuts.

**Tests**
- Component: `uses the Stage theme when the system prefers dark`
- Component: `manual theme choice overrides the system and persists`
- Unit: `every colour token is defined for both themes` (parses `tokens.css`)

### FND-4 Installable and offline

As Dylan, I want to install the app and use it without internet, so that it opens full screen on the music stand and never depends on wifi.

**Acceptance criteria**
- Given the built app, when I open it in Chrome or Edge, then I can install it, and it opens in its own window.
- Given the app was opened once, when I go offline and reload, then the library, sessions and progress all work.
- Given a new version is deployed, when I next open the app outside a session, then it updates. It never reloads in the middle of a session.

**Tests**
- E2E: `app loads and lists items while offline`
- E2E: `manifest and service worker are registered`

---

## Epic: Practice library

### LIB-1 Add an item

As Dylan, I want to add a scale, song, lick or exercise, so that the generator can schedule it.

**Acceptance criteria**
- Given the Library, when I choose "Add item", then a form asks for name (required), type, status (default Learning), keys, current key, tempo, target tempo and technique tags.
- Given an empty name, when I save, then the form shows "Give it a name." and does not save.
- Given a tempo or target outside 20–400 bpm, when I save, then the form says "Tempo should be 20–400 bpm." and does not save.
- Given a Learning item without a target tempo, when I save, then it saves, and the library row shows "no goal" in `--ink-soft`.
- Given a valid form, when I save, then the item appears in the library and has never been played ("New" instead of days since played).
- Given keys were entered, when no current key is chosen, then the first key becomes the current key.

**Tests**
- Unit: `validateItem rejects an empty name`
- Unit: `validateItem rejects tempo outside 20 to 400`
- Unit: `current key defaults to the first key`
- Component: `adding an item shows it in the library`
- Component: `shows a message and keeps the form open when the name is empty`

### LIB-2 Edit an item

As Dylan, I want to change an item's details, so that the library matches what I actually play.

**Acceptance criteria**
- Given an item, when I open it from the library, then the form is filled with its current values.
- Given I change any field and save, then the library row shows the change and `updatedAt` is newer.
- Given I cancel, then nothing changes.
- The same validation as LIB-1 applies.

**Tests**
- Component: `editing an item saves the new tempo`
- Component: `cancel leaves the item unchanged`

### LIB-3 Remove an item

As Dylan, I want to remove items I no longer practise, so that they stop coming up.

**Acceptance criteria**
- Given an item, when I choose Remove, then I am asked "Remove A Dorian from your library? Past sessions keep their history." with Remove and Cancel.
- Given I confirm, then the item disappears from the library and from future generated sessions.
- Given past sessions included the item, then their history and KPIs still count it.
- Given I removed an item by mistake, when I choose Undo in the confirmation toast within 10 seconds, then it comes back.

**Tests**
- Component: `removing asks for confirmation`
- Component: `undo restores a removed item`
- Unit: `generator ignores deleted items`
- Unit: `progress still counts entries for deleted items`

### LIB-4 Switch between Known and Learning

As Dylan, I want to move an item between Known and Learning in one tap, so that the session mix stays right.

**Acceptance criteria**
- Given a library row, when I tap its status chip, then the status flips and the chip shows ● Known in `--known` or ◐ Learning in `--learning`, always with the word.
- Given the status changes, then `statusChangedAt` is set to now.
- Given an item becomes Learning with no target tempo, then the row prompts "Set a goal tempo?".

**Tests**
- Component: `tapping the chip switches Learning to Known`
- Unit: `changing status sets statusChangedAt`
- Component: `status chip always shows a word and an icon`

### LIB-5 Browse the library

As Dylan, I want to see all my items with status, tempo and staleness at a glance, so that I know what is getting neglected.

**Acceptance criteria**
- Given items exist, then each shows as one ruled line: name, status chip, tempo / goal ("112 / 132 bpm"), and days since played.
- Given an item not played for 14 days or more, then days since played shows in `--alert`, e.g. "14 days".
- Given filter buttons All / Known / Learning / Stale, when I pick one, then the list shows only matching items.
- Given a search box, when I type, then the list filters by name and tags.
- Default sort is most stale first; I can also sort by name.
- Given an empty library, then the screen says "Nothing here yet. Add the first thing you're working on." with an Add item key.

**Tests**
- Unit: `daysSincePlayed counts whole days and is undefined for new items`
- Unit: `isStale is true from 14 days`
- Component: `stale items show days in the alert colour`
- Component: `filtering by Learning hides Known items`
- Component: `empty library shows the add prompt`

---

## Epic: Session generator

### GEN-1 Choose mode and length

As Dylan, I want to pick a mode and a length, so that the session fits my time and my mood.

**Acceptance criteria**
- Given the Setup screen, then three large mode keys show Just Play, Practice and Challenge, each with its Known/Learning split as a bar (100/0, 60/40, 20/80).
- Given length keys 15, 30, 45 and 60 minutes, then one is selected (default: my last choice, else 30).
- Given I change mode or length, then the preview list regenerates.
- The selected key uses a `--pencil` border.

**Tests**
- Component: `mode selector shows the split for each mode`
- Component: `changing length regenerates the preview`
- Component: `remembers the last mode and length`

### GEN-2 Split slots by mode

As Dylan, I want each mode to give the right mix of Known and Learning items, so that Challenge really challenges me and Just Play is relaxed.

**Acceptance criteria**
- Given the slot and split rules in `architecture.md`, when a session is generated with enough items in both pools, then the counts are exactly:

  | Length | Slots | Just Play K/L | Practice K/L | Challenge K/L |
  | --- | --- | --- | --- | --- |
  | 15 | 3 | 3 / 0 | 2 / 1 | 1 / 2 |
  | 30 | 6 | 6 / 0 | 4 / 2 | 1 / 5 |
  | 45 | 9 | 9 / 0 | 5 / 4 | 2 / 7 |
  | 60 | 12 | 12 / 0 | 7 / 5 | 2 / 10 |

- Each entry's planned time is 300 seconds.

**Tests**
- Unit: `slots are length divided by five minutes`
- Unit: `split table matches for every mode and length` (table-driven, all 12 cells)
- Unit: `just play never includes learning items`
- Unit: `every entry is planned for 300 seconds`

### GEN-3 Weighted random with staleness rotation

As Dylan, I want items I haven't played lately to come up first, so that nothing goes stale.

**Acceptance criteria**
- Given items with different `lastPlayedAt`, when sessions are generated, then the chance of picking an item rises with days since played (`weight = 1 + days`, capped at 30; never played counts as 30).
- Given an item last logged as Struggled, then its weight is multiplied by 1.5.
- Given stale items (14+ days) in a pool, then they fill that pool's slots before any non-stale item, most stale first.
- Given no item can appear twice in one session.
- Given at least one Known item is in the session, then position 0 is Known (warm-up).
- Given the same input and seed, then the output is identical. Given a different seed, then the order or selection can differ.
- Given an empty library, then no entries are returned.

**Tests**
- Unit: `same seed gives the same session`
- Unit: `no item appears twice`
- Unit: `stale items are picked before fresh ones`
- Unit: `most stale item is picked first when stale items exceed slots`
- Unit: `never-played items count as 30 days`
- Unit: `struggled items are weighted 1.5 times`
- Unit: `older items are picked more often over 10,000 seeded runs` (statistical, fixed seeds, tolerance ±3%)
- Unit: `first item is known when any known item is chosen`
- Unit: `empty library gives an empty session`

### GEN-4 Not enough items for the mode

As Dylan, I want the app to adapt when my library is too small for a mode, so that I can still practise without an error.

**Acceptance criteria**
- Given Challenge at 15 minutes (1 Known, 2 Learning) and only 1 Learning item, then the session has 2 Known and 1 Learning, and the result reports a shortfall of Learning with 1 available.
- Given a shortfall, then Setup shows, for example, "Only 1 Learning item. Challenge will be 67/33 today." with the actual percentages, and Start session stays enabled.
- Given Just Play and fewer Known items than slots, then the session is shorter and Setup says "Only 4 Known items, so this session is 20 minutes."
- Given the whole library is smaller than the slots, then every item is used once and Setup shows the shorter length.

**Tests**
- Unit: `fills missing learning slots with known items`
- Unit: `fills missing known slots with learning items in practice mode`
- Unit: `just play returns fewer entries instead of adding learning items`
- Unit: `reports requested and actual splits`
- Component: `shortfall message shows the actual split and start stays enabled`

### GEN-5 Preview and reshuffle

As Dylan, I want to see the set list before I start and reshuffle it, so that I can avoid a combination I don't fancy.

**Acceptance criteria**
- Given Setup, then the generated list shows as ruled lines: position, name, status chip, key and tempo.
- Given I press Reshuffle, then a new seed generates a new list with the same mode and length.
- Given I press Start session, then a Session and its SessionEntries (planned, no outcome) are saved with the seed, and the session screen opens in the Ready state.

**Tests**
- Component: `preview lists the generated items in order`
- Component: `reshuffle uses a new seed`
- Component: `start session saves the session and its planned entries`

---

## Epic: In-session view

### SES-1 Session screen layout and states

As Dylan, I want a session screen I can read from 1.5 m with the guitar in my lap, so that I never have to lean in.

**Acceptance criteria**
- Given a session, then the screen fills the window without scrolling and has the four fixed zones from the design bible: top bar (mode, length, "Item 2 of 6" with ticks, pause), item sheet (status chip, name, key, tags, last pencil note), readouts (timer, tempo now / goal), and action bar (Nailed it, Done, Struggled, Skip, always in that order).
- Given the session moves between states (Ready, Playing, Time up, Logging, Up next, Paused, Wrap-up), then the zones never change position and each state has one primary action, as in the design bible's state table.
- Sizes: timer 128 px, item name 64 px, tempo 56 px, nothing that needs reading below 22 px, action keys at least 96 × 160 px with 16 px gaps. Below 1100 px wide, readouts stack under the sheet and the timer is 96 px.
- The session state machine lives in core as a pure reducer (`sessionReducer(state, event)`), and the screen renders from it.
- The design bible's key cycling slots ("next key", key progress) are hidden in the MVP.

**Tests**
- Unit: `reducer goes ready to playing on start`
- Unit: `reducer goes playing to time-up when the timer reaches zero`
- Unit: `reducer goes logging to up-next to ready for the next item`
- Unit: `reducer goes to wrap-up after the last item is logged`
- Unit: `pause and resume return to the previous state`
- Component: `action bar keys are always in the same order`
- E2E: `session screen has no scroll at 1440 by 900 and at 1024 by 768`

### SES-2 Timer

As Dylan, I want a big countdown for each item, so that I move on without watching the clock.

**Acceptance criteria**
- Given Ready, when I press Start item (or Space), then the timer counts down from the planned time in mm:ss with tabular figures.
- Given Playing, then nothing else on screen moves.
- Given the timer reaches 0:00, then it turns `--learning` with one soft pulse (colour change only with reduced motion), the log keys rise to full contrast, and an optional click plays only if sound is turned on (off by default).
- Given time up is ignored for 60 seconds, then the timer counts up in `--ink-soft` as "+1:00", and overtime is saved in `actualSeconds`.
- Given I pause, then the timer stops, the page dims to 40% and "paused" is written in pencil over the timer. Resume continues from the same time.
- The timer is based on timestamps, not tick counting, so it stays accurate if the tab is in the background.

**Tests**
- Unit: `remaining time is computed from start time and pauses`
- Unit: `overtime starts counting after 60 seconds of time-up`
- Component: `timer shows mm:ss and counts down` (fake timers)
- Component: `time-up switches the timer to the learning colour`
- Component: `pausing freezes the timer and shows paused`

### SES-3 Log the outcome

As Dylan, I want one key to log how an item went, so that the app learns what I need without me filling in forms.

**Acceptance criteria**
- Given Playing or Time up, when I press Nailed it, Done, Struggled or Skip, then the entry saves the outcome, `actualSeconds`, key and `tempoEnd`.
- Given Logging, then the pressed key stays down, the tempo nudge and "+ note" stay available for 4 seconds, then the screen moves to Up next by itself. Any nudge or note restarts the 4 seconds.
- Given an outcome of Nailed it, Done or Struggled, then the item's `lastPlayedAt`, `tempo` and `currentKey` update per the logging rules.
- Given Skip, then `lastPlayedAt` does not change.
- Given Nailed it on an item with a tempo, then the item sheet shows the pencil suggestion "Clean at 112. Try 116 next time."
- Every log is saved immediately, not at the end of the session.

**Tests**
- Unit: `applyOutcome sets lastPlayedAt for nailed, done and struggled`
- Unit: `applyOutcome leaves lastPlayedAt alone for skipped`
- Unit: `applyOutcome copies tempoEnd to the item tempo`
- Unit: `nailed suggests tempo plus 4`
- Component: `logging auto-advances after 4 seconds`
- Component: `a nudge during logging restarts the 4 seconds`

### SES-4 Nudge the tempo

As Dylan, I want to bump the tempo up or down by 4 bpm, so that I can push or ease off mid-item.

**Acceptance criteria**
- Given the tempo readout, then "Miss −8" and "Clean +4" keys sit either side of the bpm, with "/ 132 goal" after it (changed by SES-12, the tempo ladder).
- Given I press Clean +4 or →, then tempo rises by 4; Miss −8 or ← lowers it by 8. It stays within 20–400.
- Given tempo reaches or passes the target, then the readout shows ✓ in `--known`.
- Given the item has no tempo, then the readout shows "— bpm" and the nudge keys set a starting tempo of 60 on first press.
- The new tempo saves as the entry's `tempoEnd`.

**Tests**
- Unit: `nudge steps by 4 and clamps to 20 to 400` (replaced by SES-12's `clean steps up 4 and miss steps down 8 within 20 to 400`)
- Component: `plus key raises the tempo by 4`
- Component: `shows the at-goal tick when tempo reaches target`
- Component: `no tempo starts at 60 on first nudge`

### SES-5 Pencil note

As Dylan, I want to jot a short note on an item, so that next time I remember what to fix.

**Acceptance criteria**
- Given the item sheet, when I press N or tap "+ note", then a plain text field opens, limited to 60 characters.
- Given I save the note, then it shows in Caveat in `--pencil` with a slight tilt, saves on the entry, and becomes the item's `lastNote`.
- Given the item comes up in a later session, then its last note shows on the item sheet.
- Given the note field is open, then the session keyboard shortcuts are paused until I press Enter or Escape.

**Tests**
- Component: `note is limited to 60 characters`
- Component: `last note shows on the item sheet next time`
- Component: `shortcuts are ignored while typing a note`

### SES-6 Keyboard and pedal controls

As Dylan, I want to run the whole session without touching the trackpad, so that my hands stay on the guitar.

**Acceptance criteria**
- Given a session, then these work: Space start/pause; 1/2/3/4 Nailed it/Done/Struggled/Skip; ←/→ tempo −4/+4; Page Down (pedal right) Done then next; Page Up (pedal left) pause; N add note.
- Given focus, then it shows as a 3 px `--pencil` ring.
- Given a Bluetooth page-turner that sends Page Up/Down or arrow keys, then it works with no setup.

**Tests**
- Component: `number keys log the matching outcome`
- Component: `page down logs done and moves on`
- Component: `space toggles pause`
- E2E: `complete a 15 minute session using only the keyboard`

### SES-7 Resume an interrupted session

As Dylan, I want to pick up where I left off if I close the tab, so that I don't lose a session.

**Acceptance criteria**
- Given a session that is `in-progress`, when I open the app, then Home asks "Pick up at item 4 of 7?" with Resume and End session.
- Given Resume, then the session opens in Ready at the first unlogged entry.
- Given End session, then the session is marked `completed` if any entry was logged, else `abandoned`, and I go to its wrap-up (or Home if abandoned).
- Given an in-progress session older than 12 hours, then it is ended automatically the same way.

**Tests**
- Unit: `finds the first unlogged entry`
- Unit: `stale in-progress sessions are ended after 12 hours`
- E2E: `reloading mid-session offers to pick up at the right item`

### SES-8 Wrap-up and keep the screen awake

As Dylan, I want a short summary at the end and a screen that stays on, so that I see what I achieved and the laptop never sleeps mid-scale.

**Acceptance criteria**
- Given the last item is logged, then Wrap-up shows minutes played, tempo gains ("A Dorian 108 → 112 ▲4"), items ready to mark Known (with a one-tap "Mark Known"), and stale items it will favour next time.
- Given Save and finish, then the session is `completed` with `endedAt`, and I return to Home.
- Given I end the session early from the top bar, then the unplayed entries stay without an outcome and the wrap-up covers what was played.
- Given a session is running and the browser supports it, then a screen wake lock is held, and released at wrap-up or pause. It is re-acquired when the tab becomes visible again.

**Tests**
- Unit: `wrap-up summary totals minutes and tempo gains`
- Component: `mark known from wrap-up switches the item status`
- Component: `requests a wake lock when playing and releases it at wrap-up` (mocked `navigator.wakeLock`)
- E2E: `finishing a session returns home and counts it this week`

---

## Epic: Progress KPIs

### PRG-1 Sessions this week

As Dylan, I want to see which days I practised this week, so that I keep a steady habit without a streak nagging me.

**Acceptance criteria**
- Given Home, then seven small ruled boxes (Mon to Sun) show a pencil tick on each day with a completed session.
- Given more than one session in a day, then the day still shows one tick, and the total "4 sessions this week" shows below.
- There is no streak counter and no message about missed days.

**Tests**
- Unit: `counts completed sessions in the current ISO week`
- Unit: `abandoned sessions do not count`
- Unit: `week starts on Monday in local time`
- Component: `ticks the days with sessions`

### PRG-2 Tempo gains

As Dylan, I want to see how much faster my Learning items have got, so that I know practice is working.

**Acceptance criteria**
- Given Home, then a KPI tile shows total bpm gained on Learning items in the last 30 days, with ▲ and a sign.
- Given an item's history view, then a sparkline shows `tempoEnd` for its last 10 sessions, with no axes, and today's point as a filled `--known` dot. Exact values are listed under it.
- Given the session screen, then the tempo readout shows the same sparkline.

**Tests**
- Unit: `tempo gain is last tempoEnd minus first tempoStart in the period`
- Unit: `skipped entries are ignored for tempo gain`
- Unit: `sparkline uses the last 10 sessions`
- Component: `gain tile shows the triangle and sign`

### PRG-3 Learning to Known

As Dylan, I want the app to tell me when an item is ready to be Known, and to count those moves, so that I can see my repertoire grow.

**Acceptance criteria**
- Given a Learning item whose last 3 logged entries in 3 different sessions all reached its target tempo, then Home and Wrap-up show "Ready to mark Known? 3 sessions at goal." with a Mark Known key.
- Given I mark it Known, then the status changes and `statusChangedAt` is set.
- Given Home, then a KPI tile shows items moved to Known in the last 30 days.

**Tests**
- Unit: `ready to mark known after 3 sessions at goal`
- Unit: `not ready when one of the last 3 was below goal`
- Unit: `not ready when the 3 entries are in fewer than 3 sessions`
- Unit: `counts moves to known within the period`
- Component: `mark known prompt appears on home`

### PRG-4 Home and library balance

As Dylan, I want a calm home screen with the few numbers that matter, so that I can start practising in one tap.

**Acceptance criteria**
- Given Home, then it shows: Start a session (primary key), sessions this week, tempo gains, Learning → Known moves, and library balance (Known count, Learning count, stale count).
- Given stale items exist, then the balance says, for example, "3 stale" in `--alert`, and tapping it opens the library filtered to Stale.
- Copy follows the design bible's voice: short, musical, no cheerleading.

**Tests**
- Unit: `library balance counts known, learning and stale`
- Component: `home shows the four KPI tiles`
- Component: `tapping stale opens the library filtered to stale`

---

## Epic: Notation and tab

Uses alphaTab. Keep it lazy-loaded so the session screen stays fast. No copyrighted tabs ship with the app.

### NOT-1 Write a short score in alphaTex

As Dylan, I want to type a lick or exercise in alphaTex and see notation and tab, so that the item carries the actual music.

**Acceptance criteria**
- Given the item editor, when I open the Score tab and type alphaTex, then a live preview renders standard notation above tab.
- Given invalid alphaTex, then the preview shows alphaTab's error in plain words and the item still saves with the text.
- Given an item has a score, then the session screen shows a "Score" toggle on the item sheet that opens it without moving the four zones.
- The score renders in both themes with readable contrast.

**Tests**
- Unit: `score ref round-trips through the repository`
- Component: `alphaTex input renders a preview` (alphaTab mocked at the module boundary)
- E2E: `typed alphaTex renders notation and tab`

### NOT-2 Import a Guitar Pro or MusicXML file

As Dylan, I want to attach a file from my own collection, so that I don't have to re-enter songs.

**Acceptance criteria**
- Given the Score tab, when I choose a .gp, .gpx, .gp5 or .musicxml/.xml file, then it is stored as a blob in `scoreFiles`, linked to the item, and rendered.
- Given a file over 10 MB or an unsupported type, then it is refused with "That file type isn't supported" or "That file is over 10 MB".
- Given a multi-track file, then I can pick which track to show, and that choice is saved.
- Given I remove the score, then the blob is deleted with it.

**Tests**
- Unit: `rejects unsupported file types and files over 10 MB`
- Component: `attaching a file links it to the item`
- E2E: `imports a small test Guitar Pro file` (a tiny file written for the tests, not a copyrighted song)

### NOT-3 Generate a scale

As Dylan, I want to generate a scale by name, key and position, so that I get correct notation and tab in any key without typing it.

**Acceptance criteria**
- Given a scale item, when I pick a scale (at least Major, Natural Minor, Dorian, Mixolydian, Major and Minor Pentatonic, Blues, Harmonic Minor), a key and a position (CAGED 1–5 or 3-notes-per-string 1–7), then the app generates alphaTex for one octave up and down and renders it.
- Given the key changes, then the notation regenerates in the new key.
- The generator lives in core (`scales.ts`) as pure functions returning notes and fret positions.

**Tests**
- Unit: `A minor pentatonic position 1 starts on fret 5 of the low E`
- Unit: `C major has no sharps or flats`
- Unit: `F major spells B flat, not A sharp`
- Unit: `every generated fret is between 0 and 24`
- Unit: `transposing up a fourth moves every note by 5 semitones`
- Component: `changing the key regenerates the score`

### NOT-4 Play back at the item tempo

As Dylan, I want to hear the score at my current tempo with a following cursor, so that I can check how it should sound.

**Acceptance criteria**
- Given an item with a score, when I press Play, then alphaTab plays it at the item's current tempo, with a cursor following the notes.
- Given I nudge the tempo, then playback speed follows the new tempo.
- Given a session item is Playing, then playback never starts by itself, and it stops when I log the item.

**Tests**
- Unit: `playback speed ratio is item tempo over score tempo`
- Component: `play uses the current item tempo` (alphaTab player mocked)
- Component: `logging an item stops playback`
