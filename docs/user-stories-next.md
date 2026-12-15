# User Stories (after the MVP)

The next round of stories, grouped into releases in [roadmap.md](roadmap.md). The format matches [user-stories.md](user-stories.md): acceptance criteria in Given / When / Then form, and named tests whose `it(...)` strings are used exactly as written.

- **Test levels:** **Unit** = Vitest in `packages/core/test/`. **Component** = Vitest + React Testing Library. **E2E** = Playwright in `apps/web/e2e/`.
- **Specs:** a story that changes a rule in [architecture.md](architecture.md) or [design-bible.md](design-bible.md) updates that doc in the same PR.
- **Persona:** "I" is Dylan, practising at home with the laptop on a music stand.

## Release 0.2: Tidy the basics

### FND-5 One theme with a dark mode switch

As Dylan, I want one look with an optional dark mode, so that the settings are simple and the app doesn't change on me when my laptop does.

**Acceptance criteria**
- Given Settings, then the theme control is a single "Dark mode" switch, off by default. The Paper / Stage / Match system choices are gone.
- Given Dark mode is off, then the app uses the Paper tokens everywhere. Given it is on, then it uses the current Stage tokens everywhere, including the session screen.
- Given the device's dark setting changes, then the app does not change.
- Given the choice, then it is remembered on this device. A saved `stage` preference from the MVP opens with Dark mode on; `paper` or no preference opens with it off.
- The design bible calls the themes Light and Dark and drops "follows the system setting". Token names do not change.

**Tests**
- Component: `dark mode is off by default`
- Component: `turning dark mode on applies the dark tokens and is remembered`
- Unit: `a saved stage preference opens in dark mode`
- Component: `the theme ignores the system dark setting`

### LIB-6 Pick keys with sharps and flats

As Dylan, I want to pick keys from a list that shows ♯ and ♭ properly, so that I never mistype a key and the app reads like music.

**Acceptance criteria**
- Given the item editor, then Keys is a multi-select of the 17 roots the scale generator uses (C, C♯, D♭, D, D♯, E♭, E, F, F♯, G♭, G, G♯, A♭, A, A♯, B♭, B), in that order.
- Keys are stored as ASCII (`C#`, `Db`) and shown with ♯ and ♭ wherever a key or note name appears: library rows, setup preview, session screen, wrap-up, scale picker.
- Given an item saved in the MVP with typed keys, then known spellings in any case (`bb`, `F#`) are read as keys. A name that isn't a key (`H`) is kept, shown as typed, and the editor says "Not a key: H" until it is removed.
- Core gains `formatKey(key)` and `parseKey(text)`.

**Tests**
- Unit: `formats sharps and flats with symbols`
- Unit: `parses typed keys in any case`
- Unit: `rejects names that are not keys`
- Component: `picked keys are stored as ASCII and shown with symbols`

### LIB-7 Major or minor for songs

As Dylan, I want each song marked Major or Minor, so that I know which key centre I'm playing over.

**Acceptance criteria**
- Given a song in the editor, then a Major / Minor choice sits next to Keys. Saving a song without one shows "Choose Major or Minor".
- Given other item types, then the choice is not shown and nothing is stored.
- Given a song with a tonality, then the key shows with it ("E minor", "E♭ major") in the library, setup preview and session screen.
- Given a song saved before this story, then it shows its key alone until it is next edited, when the choice is required.
- Item gains `tonality?: 'major' | 'minor'`.

**Tests**
- Component: `a song cannot be saved without major or minor`
- Component: `the key shows with its tonality on the session screen`
- Component: `scales do not show the major or minor choice`

### LIB-8 Preloaded technique tags

As Dylan, I want common technique tags ready to tap, so that tagging is quick and the names stay consistent.

**Acceptance criteria**
- Given the editor, then Technique tags show as chips: alternate picking, economy picking, hybrid picking, sweep picking, legato, tapping, bends, vibrato, slides, string skipping, arpeggios, chords, rhythm, fingerstyle. Tapping a chip toggles it.
- Given "Add tag", then I can type my own. Tags I've used on any item appear as chips too.
- Tags are stored lowercase and trimmed, with no duplicates. The preset list is `TECHNIQUE_TAGS` in core.

**Tests**
- Unit: `tags are stored lowercase without duplicates`
- Component: `tapping a preset chip adds and removes the tag`
- Component: `my own tags appear as chips on other items`

### LIB-9 Genre

As Dylan, I want to give an item a genre, so that I can build a session around a style.

**Acceptance criteria**
- Given the editor, then every item has an optional Genre field with suggestions: genres I've already used, then Blues, Rock, Jazz, Funk, Country, Metal, Pop, Folk, Classical, Latin.
- An item has at most one genre, stored as typed with the first letter capitalised.
- Given a library row with a genre, then it shows after the type.
- Item gains `genre?: string`.

**Tests**
- Component: `genre suggestions include genres already used`
- Component: `genre shows on the library row`

### LIB-10 New scales start with every key

As Dylan, I want a new scale to come with all 12 keys, so that I don't have to type them in.

**Acceptance criteria**
- Given I add a scale, or switch a new item's type to Scale while Keys is empty, then Keys is filled with C, D♭, D, E♭, E, F, F♯, G, A♭, A, B♭, B, and I can remove any.
- Given the first session after adding it, then it starts in C, unless I pick another first key.
- Given existing scales, then their keys don't change.

**Tests**
- Component: `a new scale starts with all twelve keys`
- Component: `editing an existing scale keeps its keys`

### NOT-5 Import several score files at once

As Dylan, I want to import a folder's worth of Guitar Pro files in one go, so that I can add my songs quickly.

**Acceptance criteria**
- Given the library, then "Import scores" opens a file picker that accepts several `.gp`, `.gpx`, `.gp5`, `.musicxml` and `.xml` files at once.
- Given each valid file, then a Learning song item is created, named after the score's title (or the file name without its extension), with the file attached on track 1 and the score's tempo as the item tempo.
- Given invalid files, then the rest still import, and a summary says "Imported 4 songs. Skipped 1: notes.pdf (That file type isn't supported)."
- Each file follows NOT-2's rules (10 MB limit, stored in `scoreFiles`).

**Tests**
- Component: `imports each valid file as a learning song`
- Component: `names the item from the score title, else the file name`
- Component: `lists skipped files with the reason`
- E2E: `import two score files and see both in the library`

### FND-6 Export and import a backup

As Dylan, I want to save my whole library and history to a file, so that clearing the browser or changing laptops never loses my practice.

**Acceptance criteria**
- Given Settings, when I press "Export backup", then a file `practice-brain-backup-YYYY-MM-DD.json` downloads with every record from all four tables (soft-deleted ones included), score bytes as base64, and a format version.
- Given "Import backup" and a valid file, then I see what it holds ("42 items, 118 sessions, 6 score files"), and "Replace my data" (confirm dialog) replaces all local data with it.
- Given a file that isn't a backup, or comes from a newer format version, then nothing changes and I see why.
- Given Settings, then it shows "Last exported 12 Nov" or "Never exported".
- Export and import go through the repository layer only. The JSON shape is defined in core (`BackupV1`) with a pure validator.

**Tests**
- Unit: `a backup round-trips every table`
- Unit: `rejects a file from a newer version`
- Component: `import asks before replacing data`
- E2E: `export, clear, import restores the library`

## Release 0.3: Practise with intent

### SES-9 A focus for each item

As Dylan, I want each item to carry one specific target, so that every slot is about one thing.

**Acceptance criteria**
- Given the editor, then every item has an optional Focus line, at most 80 characters, with the hint "What should it sound like? e.g. Even 16ths across the string change."
- Given a session item with a focus, then it shows under the item name in the name zone, at 28 px or more. Without one, nothing shows, and the zones don't move.
- Given the pencil note sheet, then "Use as next focus" copies the note into the item's focus.
- The entry saves the focus it was played with (`focus` on the entry).

**Tests**
- Component: `the focus line shows under the item name`
- Component: `no focus leaves the name zone unchanged`
- Component: `a pencil note can become the next focus`

### SES-10 Two-line wrap-up

As Dylan, I want two quick questions at the end of a session, so that I notice what's improving and know where to start next time.

**Acceptance criteria**
- Given the wrap-up, then two optional prompts show: "What got better?" and "Next time, work on…", each up to 80 characters.
- Given Enter or the right pedal, then the current prompt is skipped or saved and the next one opens. Nothing is required, and nothing is graded.
- Given a "Next time" answer, then I can pin it as the focus of one item from this session. The suggestion is the last item logged Struggled, else none.
- Answers save on the session as `reflection: { better?, next? }`.
- Given Home and a previous session with a "Next time" answer, then it shows as "Last time: work on …" above Start.

**Tests**
- Component: `both prompts can be skipped with enter`
- Component: `next time answer can be pinned as an item focus`
- Component: `home shows last time's answer`

### GEN-6 Warm-up and break guardrails

As Dylan, I want an easy start, a break in long sessions and a way to flag tension, so that I practise hard without hurting my hands.

**Acceptance criteria**
- Given a session with a Known warm-up at position 0, then it is planned at 70% of the item's tempo (rounded, never below 40), and the session screen shows "Warm-up · 70%". Logging it does not lower the item's stored tempo, unless I nudged above the item's tempo. The entry is marked `warmUp`.
- Given a 45 or 60 minute session, then a 2-minute break comes after the middle item ("Break. Shake out your hands."), with a countdown and a "Skip break" key (Page Down works too). The break isn't an entry and adds no practice time.
- Given the pencil note sheet, then a "Tension" toggle marks the entry (`tension`). Next time that item comes up, the Nailed +4 suggestion is not offered, and the note zone shows "Last time: tension. Stay loose."

**Tests**
- Unit: `warm-up is planned at 70 percent of tempo`
- Unit: `warm-up does not lower the stored tempo`
- Unit: `sessions of 45 minutes or more get one break after the middle item`
- Component: `skip break moves to the next item`
- Unit: `tension holds the tempo suggestion next time`

### SES-11 From-memory check

As Dylan, I want to play songs and licks without the page sometimes, so that I know I really have them memorised.

**Acceptance criteria**
- Given an item with a score, then the editor offers "Play from memory" (`fromMemory`).
- Given such an item in a session, then the score is hidden and the score area says "From memory". "Peek" (P) shows the score for the rest of the entry and marks it `peeked`.
- Given the Progress tab (PRG-9), then "From memory: 5 of 8" counts items set to from memory whose last logged entry was Nailed or Done without a peek.

**Tests**
- Component: `from memory hides the score until peek`
- Component: `peeking is saved on the entry`
- Unit: `counts items played from memory without a peek`

## Release 0.4: Smarter sessions

### GEN-7 Rotate through keys

As Dylan, I want a scale to move to its next key each time I play it, so that I cover every key without thinking about it.

**Acceptance criteria**
- Given an item with two or more keys and "Rotate keys" on, when an entry is logged (not Skipped) in key k, then the item's `currentKey` becomes the key after k in its list, wrapping round.
- "Rotate keys" (`rotateKeys`) is on by default for scales and off for other types.
- Given a scale with a generated score, then the session shows the notation in the entry's key, not the key saved on the score.
- Given rotation is off, then today's rule stays: `currentKey` becomes the key played.
- `CLAUDE.md` and `product-brief.md` drop automatic key cycling from out of scope.

**Tests**
- Unit: `logging moves a rotating item to its next key`
- Unit: `the last key wraps to the first`
- Unit: `skipping does not rotate the key`
- Component: `a generated scale is drawn in the entry's key`

### GEN-8 Review dates that stretch

As Dylan, I want each item to come back when it's due, sooner if I struggle and later if I've nailed it, so that my time goes where it's needed.

**Acceptance criteria**
- Each item gets `intervalDays` and `dueAt`. When an entry is logged: Nailed doubles the interval (capped at 60 days), Done keeps it, Struggled sets it to 1 day, Skipped changes nothing. Then `dueAt` = the play date + interval.
- Items without an interval start at 7 days if Known and 2 if Learning, due from `lastPlayedAt` (never played = due now).
- The generator picks overdue items first, most overdue first (days overdue ÷ interval), before a weighted draw of the rest (today's `1 + days` weight and Struggled ×1.5). This replaces the 14-day stale rule.
- A Learning item already played today is not picked again today unless its pool would run short.
- The library's "Stale" filter becomes "Due", and the wrap-up's stale list becomes "Due next".
- `architecture.md` generator rule 5 is rewritten, and the GEN-3 staleness tests are replaced.

**Tests**
- Unit: `nailed doubles the interval up to 60 days`
- Unit: `struggled resets the interval to one day`
- Unit: `overdue items are picked before others, most overdue first`
- Unit: `a learning item played today is not picked again today`
- Unit: `items without an interval start at 7 or 2 days`

### NOT-9 See the whole score

Added from Dylan's feedback on NOT-5: an imported Guitar Pro song was cut off below its first lines. Built next after GEN-8 because it affects a core feature.

As Dylan, I want to see a whole imported score, not just its top, so that I can play a real song from the music stand.

**Why it's cut off today:** in a session the score sits in a fixed-height panel with `overflow: hidden`, alphaTab draws it at full size with scrolling turned off (`scrollMode: 'Off'`), and there's no zoom. A Guitar Pro song is many systems tall, so everything below the first few lines is clipped and can't be reached.

**Acceptance criteria**
- Given a score longer than the score panel, then the panel scrolls vertically inside its own zone, so every bar can be reached. The page itself still never scrolls, and the other three zones don't move (design bible).
- Given any score, then it is drawn to the panel's width: nothing is cut off on the right at 1440×900 or 1024×768.
- Given playback, then the panel follows the cursor so the bar being played stays in view (alphaTab's scroll element is the panel).
- Given the score row, then "−" and "+" keys zoom the notation in steps (75%, 100%, 125%, 150%; default 100%). The zoom is remembered on this device. At 100% the tab numbers stay readable from a laptop on a music stand.
- Given the keyboard, then ↑ and ↓ scroll the score while it is open (the pedal keys keep their session meanings).
- The editor's score preview follows the same rules: nothing clipped, and the whole score can be reached.
- The design bible's session layout and controls table describe the score panel, zoom and ↑/↓.

**Tests**
- E2E: `a long score scrolls to its last bar without scrolling the page` (1440×900 and 1024×768, using a long fixture score written for the test)
- Component: `zoom keys change the score scale and are remembered`
- Component: `playback scrolls the score panel, not the page`

### GEN-9 Mix mode

As Dylan, I want a mode that ignores Known and Learning, so that some days I just get a random spread of my whole library.

**Acceptance criteria**
- Given setup, then a fourth mode "Mix" sits after Challenge. Its bar is one neutral bar labelled "Any".
- Given Mix, then every slot is drawn from the whole library with the same due and weighting rules, and a Known warm-up still opens when any Known item is chosen.
- `SessionMode` gains `'mix'`, and the split rules in `architecture.md` say Mix has no split.

**Tests**
- Unit: `mix draws from known and learning together`
- Unit: `mix still opens with a known warm-up`
- Component: `mix shows a single any bar`

### GEN-10 Filter a session by genre, technique and key

As Dylan, I want to build a session around a style, a technique or a key, so that I can focus a whole practice on one thing.

**Acceptance criteria**
- Given setup, then optional chip rows show Genre, Technique and Key, listing only values used in my library. No chips chosen means the whole library.
- Matching: an item matches a row if it has any chosen value; it must match every row that has a choice.
- The mode split applies to the matching items. If too few match, the session is shorter, and setup says "Only 3 items match your filters."
- Given a key filter, then each matching item is played in the first chosen key it has, and a generated scale is drawn in that key.
- Filters are remembered with mode and length, and saved on the session (`filters`).

**Tests**
- Unit: `filters combine any within a row and all across rows`
- Unit: `a key filter sets the entry key`
- Unit: `too few matches gives a shorter session with a message`
- Component: `chosen filters are remembered`

## Release 0.5: See real progress

### SES-12 Tempo ladder

As Dylan, I want the tempo to climb a little after a clean rep and drop back after a miss, so that I only speed up once it's clean.

**Acceptance criteria**
- Given the tempo zone, then the keys read "Miss −8" and "Clean +4" (← and → still work). The bpm stays within 20–400.
- Given an item marked Tension last time (GEN-6), then "Clean +4" still works, but the readout shows "Hold" in pencil as a reminder.
- SES-4's acceptance criteria and the design bible's tempo readout change to match. Step sizes are `LADDER_UP = 4` and `LADDER_DOWN = 8` in core.

**Tests**
- Unit: `clean steps up 4 and miss steps down 8 within 20 to 400`
- Component: `miss key lowers the tempo by 8`
- Component: `tension shows hold on the readout`

### PRG-5 Clean tempo

As Dylan, I want my progress measured at the tempo I actually played clean, so that a hopeful nudge never counts as a gain.

**Acceptance criteria**
- An item's clean tempo is the highest `tempoEnd` of its entries logged Nailed (`cleanTempo` in core). It has none until one exists.
- Given the session screen, then "Clean 112" shows small (22 px) under the working tempo. Given the item's history, then the sparkline marks clean points.
- Ready to mark Known becomes: Nailed at or above target in 3 different sessions.
- The tempo gains KPI becomes the clean tempo now minus the clean tempo before the period, for Learning items that had one before it.
- "Top tempo" in the KPI dashboard is the clean tempo.
- `architecture.md` progress rules are updated.

**Tests**
- Unit: `clean tempo is the highest nailed tempo`
- Unit: `done and struggled entries do not raise clean tempo`
- Unit: `ready to mark known needs nailed at goal in three sessions`
- Unit: `tempo gain uses clean tempo`

### PRG-6 Total practice time

As Dylan, I want to see how much I've practised in total and this week, so that I can see the hours add up.

**Acceptance criteria**
- Practice time is the sum of `actualSeconds`, overtime included, over entries logged with any outcome except Skipped. Breaks and unplayed entries add nothing.
- Given Home, then it shows "42 h 10 min practised" (all time) and "2 h 5 min this week" (ISO week, local time). Under an hour shows minutes only ("35 min").

**Tests**
- Unit: `practice time sums logged entries including overtime`
- Unit: `skipped entries add no practice time`
- Component: `home shows total and this week`

### PRG-7 Milestones

As Dylan, I want a quiet note when I pass a round number of hours, so that I notice the milestone without any fuss.

**Acceptance criteria**
- Milestones are 10, 25, 50 and 100 hours, then every 100 hours.
- Given a session whose logged time takes the total past a milestone, then the wrap-up shows one pencil line: "100 hours practised." Nothing else changes: no badge, sound, animation or Home banner.
- Each milestone shows once, worked out from the total before and after the session.

**Tests**
- Unit: `milestones are 10 25 50 100 then every 100 hours`
- Unit: `a session crossing a milestone reports it once`
- Component: `wrap-up shows the milestone line`

### PRG-8 Progress tab and tempo table

As Dylan, I want one page that shows where every item stands against its goal, so that I can see what's close and what needs work.

**Acceptance criteria**
- Given the main nav, then a "Progress" tab sits after Library. Home keeps the week boxes, total time and its tiles.
- Given the Progress tab, then a headline shows the average % of goal across Learning items that have a target ("Learning items at 78% of goal").
- Below it, a table lists every item with a tempo: name, status (word and icon), working tempo, top (clean) tempo, target and % of goal, plus its sparkline. % of goal = clean tempo (or working tempo before any Nailed) ÷ target, capped at 100%.
- It sorts by % of goal, lowest first, or by name, and filters by type.

**Tests**
- Unit: `percent of goal uses clean tempo, else working tempo`
- Unit: `average percent of goal covers learning items with a target`
- Component: `progress table sorts by percent of goal`
- E2E: `progress tab shows an item's clean tempo after a nailed entry`

### PRG-9 Songs and scales breakdown

As Dylan, I want to see how many songs, scales, licks and exercises I know and am learning, so that I can keep the library balanced.

**Acceptance criteria**
- Given the Progress tab, then one card per type (Songs, Scales, Licks, Exercises) shows its Known and Learning counts (word and icon) and minutes practised this calendar month.
- Given SES-11 is built, then the Songs card also shows "From memory: 5 of 8".

**Tests**
- Unit: `counts known and learning per type`
- Unit: `minutes this month per type`
- Component: `shows a card for each type`

## Release 0.6: Problem spots

### NOT-6 Mark a problem spot

As Dylan, I want to mark the bars that keep going wrong, so that they become their own thing to practise.

**Acceptance criteria**
- Given an item with an alphaTex or file score, then "Make a spot" on its Score tab lets me choose a start and end bar (number pickers, and dragging across bars on the score).
- Saving creates a Learning item of the same type, named "Song name · bars 9–12", with `parentId` and `bars`, the parent's key, tonality and genre, a tempo 20% below the parent's, and the parent's target.
- Given the library, then spots are listed under their parent. Removing a parent asks whether to remove its spots too.

**Tests**
- Unit: `a spot copies key and target and starts 20 percent slower`
- Component: `make a spot creates a learning item under its parent`
- Component: `removing a parent asks about its spots`

### NOT-7 Practise a spot

As Dylan, I want a spot to show and loop just its bars, so that I can drill them without hunting through the song.

**Acceptance criteria**
- Given a spot in a session, then the score shows only its bars, and Play loops them at the spot's tempo until I stop or log.
- The generator treats spots as ordinary items in their status pool.

**Tests**
- Component: `a spot shows only its bars`
- Component: `play loops the spot's bars`

### NOT-8 Back into context

As Dylan, I want to be told when a spot is clean, so that I put it back into the full piece.

**Acceptance criteria**
- Given a spot that is ready to mark Known (PRG-5's rule), then the wrap-up says "Bars 9–12 are clean at goal. Play them in the full song next time." with "Mark Known".
- Given I mark it Known, then the parent's next session shows "Spot clean: bars 9–12" in its note zone once.

**Tests**
- Component: `wrap-up suggests playing a clean spot in context`
- Component: `the parent shows the clean spot once`

## Added: PDF scores

Not slotted into a release; built on its own while other work was paused.

### NOT-10 Attach a PDF score

Added from Dylan's request on 2026-12-01.

As Dylan, I want to attach a PDF as a song's score, so that sheet music I only have as a PDF shows on the music stand while I practise.

**Why:** the Score tab only took alphaTex, generated scales and Guitar Pro / MusicXML files (NOT-1 to NOT-3). A lot of real sheet music and tab only exists as PDF. alphaTab stays for everything it does now; a PDF is one more kind of score next to it.

**Acceptance criteria**
- Given the Score tab, then the file picker also accepts `.pdf` up to 10 MB (`validateScoreFile` in core). Other types and bigger files are refused with the existing messages.
- Given a valid PDF, then its bytes are stored in `scoreFiles` through `ScoreFileRepository` (no other code touches Dexie), and the item links to it with a new `ScoreRef` variant `{ kind: 'pdf', fileId, fileName }`. Replacing or removing it follows NOT-2's rules (soft delete, Undo brings it back).
- Given an item with a PDF in a session, then the score panel shows every page, drawn to the panel's width with nothing cut off on the right at 1440×900 or 1024×768, and scrolls vertically inside its own zone. The page itself never scrolls and the other three zones never move (NOT-9 rules).
- Given the keyboard, then ↑ and ↓ scroll the PDF and "−" / "+" zoom it (75 / 100 / 125 / 150%, the same remembered zoom as NOT-9). The pedal keys keep their session meanings.
- Given "Play from memory" (SES-11) on an item with a PDF, then the PDF is hidden, the panel says "From memory", and Peek (P) shows it and marks the entry `peeked`.
- Given a PDF score, then there is no Play button, no tempo cursor and no key transposition, and the score row says "PDF: no playback" in words. Tempo nudges and logging still work as for any item.
- Given the editor, then its preview shows the PDF with the same rules.
- Given no network (PWA offline), then an attached PDF still opens: the viewer code is precached and the bytes come from IndexedDB.
- Given a backup export (FND-6), then PDF scores are included and restore.
- Given a file that isn't a readable PDF, then the editor says "That PDF couldn't be opened" and nothing is saved.
- Given a copy-protected PDF (owner password, printing allowed, copying not, as Finale exports), then it opens and draws like any other.

**Known limits (not in this story)**
- No playback, cursor, tempo-synced follow or transposition for PDFs. They are images of music, not notes alphaTab can read.
- No problem spots (NOT-6 to NOT-8) on a PDF, since those are bar ranges.
- "Import scores" (NOT-5) keeps skipping PDFs. Bulk PDF import can be a later story.
- Cloud storage for PDFs comes with ACC-3, which already covers `scoreFiles`.

**Tests**
- Unit: `accepts a pdf up to 10 MB and refuses larger files`
- Component: `attaching a pdf stores it and links it as a pdf score`
- Component: `a pdf score shows no playback controls`
- Component: `from memory hides a pdf score until peek`
- E2E: `a multi-page pdf scrolls to its last page without scrolling the page` (1440×900 and 1024×768, with a fixture PDF written for the test)
## Release 0.7: Chord charts

Added from Dylan's request on 2026-12-14: chord charts like the ones on Ultimate Guitar (lyrics with chords above the words, section labels, chord diagrams, transpose, autoscroll). Decisions Dylan approved on 2026-12-14:

1. **Format:** a chart is ChordPro text. Chords-over-words text (the usual Ultimate Guitar layout) is converted to ChordPro when pasted.
2. **No new library:** the parser, converter and transposer are written in `packages/core`. ChordSheetJS is GPL-2.0-only, so it is not used.
3. **Beside the score:** a chart is its own field, so a song can have both a score (tab file, alphaTex) and a chart.
4. **Autoscroll is opt-in** and moves only the chart area; pedal paging is the default. This is the one exception to "nothing moves while the timer runs".
5. **Diagrams** come from a checked subset of chords-db (MIT), vendored into core as data with its licence. No runtime dependency.
6. **Content rule:** no chart ships with the app, and the app never fetches one from Ultimate Guitar or any other site. Charts are pasted, typed or imported by the player. Test fixtures are written for the tests.

Data model: Item gains `chart?: { source: string; capo?: number; voicings?: Record<string, number>; scrollSpeed?: number; durationSeconds?: number }`. No new table.

### CHD-1 Paste a chord chart

As Dylan, I want to paste a chord chart into a song, so that the chords and words I play from live with the song.

**Acceptance criteria**
- Given a song in the editor, then a Chart tab has a text box and a live preview beside it.
- Given I paste chords-over-words text (chord lines above lyric lines, `[Verse]`-style labels, `Capo 2` lines), then it is converted to ChordPro: each chord sits before the syllable it was written above, labels become sections, and a capo line becomes `{capo:}`. Chord-only lines stay chord lines.
- Given I paste or type ChordPro, then it is kept as it is.
- The chart supports `{title}`, `{artist}`, `{key}`, `{capo}`, `{tempo}`, `{duration}`, `{comment}`, `{start_of_verse}`/`{end_of_verse}`, `{start_of_chorus}`/`{end_of_chorus}`, `{start_of_bridge}`/`{end_of_bridge}`, `{chorus}` and inline `[Chord]`. Unknown directives are kept and ignored. A line that can't be parsed shows "Line 12: …" in the preview, like alphaTex errors.
- Saved as `chart` on the item. An item without a chart loads as before. Backup export and import (FND-6) include it.
- Library rows show a "Chart" marker for songs with a chart.
- No chart text ships with the app, and the app makes no network request to fetch one.

**Tests**
- Unit: `chords over words converts to inline chordpro`
- Unit: `section labels and capo lines become directives`
- Unit: `parse chart gives sections, lines, chords and words`
- Unit: `unknown directives are kept and ignored`
- Component: `pasting a chart shows a live preview`
- Component: `a parse error names its line`

### CHD-2 Play from the chart in a session

As Dylan, I want a song's chart on the session screen, readable from the music stand, so that I can play the song without another device.

**Acceptance criteria**
- Given a song with a chart in a session, then the chart opens in the score area: chords 28 px bold above their syllables, lyrics 28 px, section labels 22 px; nothing under 22 px. It flows into as many columns as fit a full lyric line at that size (one on a laptop's sheet at 1440×900 and 1024×768, two on a wider screen).
- Given a song with both a chart and a score, then the chart shows first, and S and C switch between Score and Chart.
- Given a long chart, then ↑/↓ (a pedal in arrow mode) turn one page of the chart inside its area. Page Down / Page Up keep their session meanings. The page and the other three zones never move.
- Given `{chorus}`, then the chorus label and its chords show, not the lyrics again.
- "−" and "+" zoom 75 to 150%, remembered on this device.
- The design bible gains the chart layout and its keys.

**Tests**
- Component: `a song with a chart shows it in the score area`
- Component: `S and C switch between score and chart`
- E2E: `a long chart pages to its end without scrolling the page` (1440×900 and 1024×768, with a fixture chart written for the test)

### CHD-3 Transpose and capo

As Dylan, I want the chart in the key I'm playing, so that I can rotate keys or move a song to suit my voice.

**Acceptance criteria**
- Given a chart with `{key: G}` and the item's current key A, then every chord shows a whole step up, spelled for A (`D/F#` → `E/G#`, `Cadd9` → `Dadd9`).
- Given a flat key, then chords use flats (`B♭`, never `A♯`); stored ASCII, shown with ♯/♭ (LIB-6).
- Given no `{key}`, then the first chord's root is the chart's key.
- Given a capo, then the chart shows the shapes fingered and one line says "Capo 2 · shapes in G, sounds in A".
- Given key rotation (GEN-7), then the next session's chart is in the next key with no extra rule.
- Transposition lives in core (`transposeChord`, `transposeChart`), pure and deterministic.

**Tests**
- Unit: `transposes roots and bass notes and keeps suffixes`
- Unit: `spells chords for the target key`
- Unit: `capo shows shapes below the sounding key`
- Component: `a rotating song shows its chart in the next key`

### CHD-4 Chord diagrams

As Dylan, I want a diagram for each chord in the song, so that I can check a shape without looking it up.

**Acceptance criteria**
- Given a chart, then a strip of diagrams for every chord used (after transpose and capo), in order of first use, sits at the top of the chart's first page and flows into its pages, so none is cut off. D hides or shows it, remembered on this device.
- Diagrams come from a checked subset of chords-db (MIT), vendored into core as data with its licence: major, minor, 7, maj7, m7, sus2, sus4, add9, dim, aug and m7♭5, up to two voicings each. A slash chord uses its chord's diagram with the bass note named under it.
- Tapping a diagram cycles its voicings; the choice is remembered on the item.
- A chord with no data shows its name and "No diagram".
- Drawn as our own SVG with theme tokens, readable from 1.5 m.

**Tests**
- Unit: `every vendored voicing plays the chord's notes`
- Unit: `chord names map to diagram data, including flats and slash chords`
- Component: `the diagram strip lists each chord once in order`
- Component: `tapping a diagram cycles and remembers its voicing`

### CHD-5 Autoscroll

As Dylan, I want the chart to scroll on its own when I play a song through, so that I can keep both hands on the guitar.

**Acceptance criteria**
- Given a chart open in a session, then A starts and stops autoscroll. It is off when the item opens.
- Given autoscroll starts, then the chart becomes one tall column, from the line at the top of the page in view, and glides so its last line comes into view as the song ends.
- Speed comes from the chart's `{duration}`, else the song length typed on the editor's Chart tab ("3:30"), else 3:30; "," and "." step it 10% slower or faster (50–200%), remembered on the item. The chart's row shows "Speed 100%" while it runs.
- Only the chart area moves; the page and the other three zones never do. Logging, pausing or moving on stops it, and resuming doesn't restart it. With reduced motion it steps a page at a time instead of gliding.
- The design bible's motion rule gains this one exception.

**Tests**
- Unit: `scroll speed comes from the duration and the chart height`
- Component: `A starts and stops autoscroll`
- Component: `logging stops autoscroll`

### CHD-6 Import chart files

As Dylan, I want to import ChordPro files in bulk, so that charts I already keep come in at once.

**Acceptance criteria**
- Given the Library's Import scores (NOT-5), then `.cho`, `.chopro`, `.chordpro` and `.txt` files are accepted too. Each becomes a Learning song named from `{title}` (else the file name), with its chart, key and tempo when present. A `.txt` file is read as chords over words.

**Tests**
- Component: `importing chordpro files creates songs with charts`

## Added: Focus view

Not slotted into a release; asked for after the chord chart work (0.7) and built on its own. GitHub issue #136.

### NOT-12 Focus view for the score

Added from Dylan's request on 2026-12-15.

As Dylan, I want to blow the score up to fill the screen while I play, so that I can read more of it from the music stand without scrolling.

**Why:** in a session the score (NOT-9), a PDF (NOT-10) and a chord chart (CHD-2) all share one area: the item sheet, 7 of 12 columns, under the top bar and above the 120 px action bar. On a 1440×900 laptop that is roughly 750 px wide and well under half the screen; at 1024×768 a chart page holds about two lines of lyrics. Focus gives the open sheet the whole window for as long as I want it, then puts the four zones back exactly as they were.

Defaults that stand (Dylan didn't object): smaller log keys in the bar; Focus has its own zoom up to 200%; Focus carries on to the next item if it has a score or chart; session screen only.

**Acceptance criteria**

*Opening and closing*
- Given a score, PDF or chord chart open in a session, then a "Focus" key sits on its row, and F (or the key) opens Focus.
- Given Focus opens, then the app asks the browser for fullscreen (Fullscreen API on the whole app, so the keys and the bar keep working). If the API is missing or refused (iPhone Safari, a browser setting), then Focus still opens as a fixed overlay that covers the whole window. Either way the result looks the same.
- Given Focus is open, then Esc, F or the "Exit focus" key closes it, and the session screen comes back with its four zones unchanged, the same item, timer and scroll position or chart page.
- Given I leave browser fullscreen some other way (the browser's own Esc, a gesture, switching window), then Focus closes too; the app never shows the slim bar outside Focus or the four zones inside it.
- Given nothing is open in the score area (no score or chart, or "Play from memory" before Peek), then F does nothing and no Focus key shows.

*What Focus shows*
- The open sheet fills the window except one slim bar along the bottom, where the action bar normally sits. The bar holds, left to right: Exit focus; item name (cut short with "…" when there's no room) and key; timer; tempo; the sheet's own controls (Play for alphaTab, "PDF: no playback" for a PDF, "Page 2 of 5" for a chart; − / + zoom); then Nailed it, Done, Struggled, Skip, in that order, Done as the one primary key.
- The bar keeps the bible's floor: nothing that needs reading under 22 px, keys at least 56 px tall with 16 px between them. It is shorter than the session action bar on purpose; the design bible records this as Focus's one exception to the 96 px action key rule.
- The sheet is drawn to the full window width: nothing cut off on the right at 1440×900 or 1024×768, and the page itself never scrolls.
- A score or PDF scrolls inside the Focus area with ↑ / ↓; during playback the area follows the cursor (NOT-9). A chart flows into as many columns as fit (two at 1440 wide) and ↑ / ↓ turn a page (CHD-2).
- − / + zoom 75 / 100 / 125 / 150 / 175 / 200%. Focus remembers its own zoom on this device, apart from the sheet's zoom, so a big Focus zoom doesn't blow up the normal sheet.
- When a chord diagram strip (CHD-4) or autoscroll (CHD-5) exists, it works in Focus the same way it does on the sheet. Problem spots (NOT-7) and generated scales show in Focus like any score.

*During the session*
- Every session key keeps its meaning in Focus: Space, 1–4, ← / →, Page Down (Done, then next), Page Up (Pause), N, P, C / S. A pedal works with no extra setup.
- Time up turns the bar's timer `--learning` with one pulse (no pulse with reduced motion); Logging shows the tempo nudge in the bar; Paused dims the sheet to 40% and writes "paused" over the bar's timer.
- Given I move on to the next item, then Focus stays open if that item has a score or chart, and closes (back to the four zones) if it doesn't. Wrap-up always closes it.
- Opening and closing Focus is a cut or a fade of 250 ms or less, and a plain cut with reduced motion. Nothing moves while the timer runs.
- The screen wake lock stays held in Focus.
- The design bible's session layout, controls table (F, Esc) and accessibility notes describe Focus.

**As built (2026-12-15)**
- Opening and closing is a plain cut. The sheet is never rebuilt: its controls row moves into the bar, so a score keeps its scroll position and a chart turns to the page that holds the line being read after it reflows.
- To keep the bar on one line, Diagrams, Autoscroll and the chart's ↑ / ↓ keys stay on the keyboard only (D, A, ↑ / ↓) in Focus; "Page 2 of 5" and Autoscroll's speed still show. Below 1280 px wide the bar also drops "bpm", the zoom percentage, the key and the word "focus" on the Exit key (still named "Exit focus" for screen readers), and the item name gives way first.
- The mid-session break (GEN-6) also closes Focus, like the wrap-up.

**Known limits (not in this story)**
- Focus is for the session screen only. The editor's preview keeps its fixed size.
- No "fit whole page" mode for PDFs; Focus fits width and zooms. Fit-page can be a later story if a PDF page is still too tall.
- No second screen or presenter view.

**Tests**
- Component: `F opens focus and Esc closes it`
- Component: `focus falls back to a full-window overlay without the fullscreen api`
- Component: `leaving browser fullscreen closes focus`
- Component: `log keys and pedal keys work in focus`
- Component: `focus stays open for a next item with a score and closes for one without`
- Component: `focus zoom is remembered apart from the sheet zoom`
- E2E: `focus fills the window with the score and gives the four zones back` (1440×900 and 1024×768: a long fixture score and a fixture chart written for the test; checks the sheet's width, that the page never scrolls, and that the zones are back where they were)

## Later: Account and sync

Needs Dylan's go-ahead before work starts, because it adds a hosted Supabase project. The stories are outlined here and get named tests when they are planned.

### ACC-1 Sign in

As Dylan, I want to sign in with my email, so that my practice belongs to an account rather than one browser.

**Acceptance criteria**
- Given Settings, then "Sign in" sends a magic link to my email (Supabase Auth). Signed in, Settings shows my email and "Sign out".
- The app works fully signed out, as today.

### ACC-2 Sync my library

As Dylan, I want the same library and history on my laptop and phone, so that I can practise anywhere.

**Acceptance criteria**
- Given I sign in for the first time on a device with data, then that data uploads.
- Given changes on two devices, then each record keeps the version with the latest `updatedAt` (last write wins). Deletes sync as soft deletes.
- Given no connection, then changes queue and sync when the connection returns. Settings shows "Synced 2 min ago" or "Offline, will sync".

### ACC-3 Score files in cloud storage

As Dylan, I want my score files to follow me too, so that a song's notation shows on every device.

**Acceptance criteria**
- Given a signed-in user, then score file bytes upload to Supabase Storage, and `scoreFiles` keeps the reference.
- Given a device without the bytes, then they download the first time the score is shown, and stay cached for offline use.
