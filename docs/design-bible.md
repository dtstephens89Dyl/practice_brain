# Practice Brain Design Bible

Nov 29, 2026 · Dylan

> Exported from the [Design Bible Claude Doc](https://claude.ai/artifact/827ZEKoxtTdsECJKmiNBcP) on 2026-11-29. If the two disagree, update this file to match the Doc and note the change in the PR.
>
> **MVP scope note:** a few elements here belong to features that come after the MVP (automatic key cycling, so "next key" and key progress "5 of 12"). Build them as optional slots that hide when there is no data. See [user-stories.md](user-stories.md) for what is in scope.

## Direction

Practice Brain looks like a teacher's practice notebook, with a few big readouts on top. The notebook sets the mood and the readouts carry the numbers you need mid-song. This follows Dylan's picks from the [style review](https://claude.ai/artifact/2xSw5CEBY9naVT8GYgHswr): Practice Journal as the base, with parts borrowed from three others.

| Source | What we take | What we leave |
| --- | --- | --- |
| Practice Journal (base) | Ruled paper, serif item names, mono data, blue-pencil notes, offset sheet shadow | Low-contrast greys on the session screen |
| Stage Monitor | Giant timer and tempo numerals, a dark "Stage" theme for evening practice, amber as the Learning colour | All-caps condensed type, black-only screens |
| Hardware Panel | Chunky, physical-feeling action keys, one colour per control | Knobs, lowercase-everything, faux hardware textures |
| Coach Dashboard | KPI tiles, tempo sparkline, a wrap-up stats view | Dense chart grids during a session |

Ruled out: Swiss Grid and Habit Tiles.

## Design principles

Every screen decision is checked against these six rules, in this order.

1. **Readable from the stool.** The session screen works from 1.5 m away with a guitar in your lap. If a number matters mid-song, it is big.
2. **One glance, one tap.** Between items you look once and hit one key. No menus, no scrolling, nothing to hunt for.
3. **Notebook first, dashboard second.** The session screen shows at most three KPIs. The rest of the stats live on the wrap-up and library screens.
4. **Progress is the reward.** Tempo gains and Learning to Known moves are the celebrations. No confetti, badges or points.
5. **Calm while playing, clear at transitions.** Nothing moves while the timer runs. Colour and motion happen only when time is up or an item changes. The one exception is a chord chart's autoscroll (CHD-5), which the player starts themselves and which moves only the chart area.
6. **Your notes matter.** Pencil notes are part of the main design, not tucked behind a menu. Last session's note shows on the item card.

## Color

There are two themes built from one set of tokens: Light (the Paper tokens) and Dark (the Stage tokens). Light is the default. Settings has one "Dark mode" switch, off by default and remembered on the device; the app never changes with the system setting. Contrast is measured against the sheet colour.

| Token | Light (Paper) | Dark (Stage) | Contrast P / S | Use |
| --- | --- | --- | --- | --- |
| `--paper` | #EEF0EA | #14181D | n/a | Page background, ruled lines sit on it |
| `--sheet` | #FBFBF8 | #1D232A | n/a | Cards, the item sheet, KPI tiles |
| `--rule` | #D7DCD2 | #2A323B | n/a | Ruled lines, borders, the offset sheet shadow |
| `--ink` | #26313D | #E8EBE4 | 12.7 / 13.1 | Item names, readouts, primary text |
| `--ink-soft` | #5C6672 | #9AA5B1 | 5.6 / 6.3 | Labels, secondary text (never on the session readouts) |
| `--pencil` | #2457C5 | #8FB0FF | 6.2 / 7.4 | Notes, links, focus ring, the selected state |
| `--known` | #2E7A58 | #5FCF9A | 5.0 / 8.2 | Known status, tempo gains |
| `--learning` | #9A5B00 | #FFB020 | 5.2 / 8.7 | Learning status, the timer at time-up |
| `--alert` | #B3361B | #FF7A5C | 5.9 / 6.2 | Struggled, due (overdue) items, errors |

Rules:

- The primary action key is solid `--ink` with `--sheet` text. That keeps the brightest contrast on the button you press most.
- Known and Learning always show a word and an icon too (● Known, ◐ Learning). Colour is never the only signal.
- Amber `--learning` is the only loud colour. Use it for one thing per screen at most.

## Typography

Four faces, each with one job. All are free on Google Fonts.

| Role | Face | Used for |
| --- | --- | --- |
| Names | Fraunces SemiBold | Item names, screen titles. The notebook voice. |
| Numbers | IBM Plex Mono, tabular figures | Timer, tempo, keys, KPIs, labels. Digits never shift width. Keys always use ♯ and ♭, never # or b. |
| Interface | IBM Plex Sans | Buttons, body text, forms. Sturdier than mono at a distance. |
| Notes | Caveat SemiBold | Pencil notes only, 60 characters max. Never for data or buttons. |

Type scale for the session screen, at a 1440 × 900 laptop display:

| Element | Size / line height | Face |
| --- | --- | --- |
| Timer | 128 / 1.0 | Plex Mono Medium |
| Item name | 64 / 1.05 | Fraunces SemiBold |
| Focus line (under the item name, only when set) | 28 / 1.25 | Plex Sans Medium |
| Tempo readout | 56 / 1.0 | Plex Mono Medium |
| Pencil note | 36 / 1.1 | Caveat SemiBold |
| Up next | 28 / 1.2 | Fraunces SemiBold |
| Action keys | 24 / 1.0 | Plex Sans SemiBold |
| Chips, KPI values | 22 / 1.2 | Plex Mono Medium |
| Labels | 16 / 1.2, uppercase, 0.08em tracking | Plex Mono Regular |

Other screens (library, settings, wrap-up) use a calmer scale: body 18, H1 40, H2 28, labels 14. Nothing on the session screen goes below 16 px, and nothing that needs reading goes below 22 px.

## Spacing and layout

Everything sits on an 8 px grid, and the ruled paper lines every 32 px are the baseline rhythm.

- **Spacing scale:** 4, 8, 12, 16, 24, 32, 48, 64, 96 px. Use `gap` between siblings, not margins.
- **Ruled lines:** 1 px `--rule` every 32 px on `--paper`. Text blocks on the page align to them. Cards (`--sheet`) cover the lines.
- **Corners:** 4 px on sheets and tiles, so they read as paper. 10 px on action keys, so they read as buttons. No pill shapes except status chips.
- **Depth:** one offset shadow, `6px 6px 0 var(--rule)`, with no blur. It means "a sheet on the desk". Action keys get a 4 px bottom edge in a darker shade instead, borrowed from Hardware Panel, and lose it when pressed.

The session screen is landscape and fills the window with no scrolling. It has four fixed zones, which stay in the same place for every item.

| Zone | Position | Holds |
| --- | --- | --- |
| Top bar | Full width, 64 px tall | Mode, session length, item 4 of 7 with progress ticks, pause |
| Item sheet | Left, 7 of 12 columns | Status chip, item name, key and next key, technique tags, last pencil note |
| Readouts | Right, 5 of 12 columns | Timer, tempo now and goal with sparkline, one context KPI |
| Action bar | Full width, 120 px tall, bottom | Nailed it, Done, Struggled, Skip, always in that order |

Below 1100 px wide the readouts stack under the item sheet and the timer shrinks to 96 px. The action bar never moves.

## Components

The core set, enough to build the session, library and wrap-up screens.

| Component | Look | States | From |
| --- | --- | --- | --- |
| Item sheet | `--sheet` card, 4 px corners, offset shadow, sits on the ruled page | Default, active (2 px `--ink` border), done (dimmed to 60%) | Journal |
| Status chip | Pill, mono 22 px, icon + word: ● Known in `--known`, ◐ Learning in `--learning` | Static; tap in the library to switch | Journal + Stage |
| Key pill | Mono, underlined like a written field: "Key A → next D" | Current, next, done (struck through) | Journal |
| Timer | Plex Mono 128 px, `--ink` | Running, paused (pencil "paused" over it), time-up (`--learning`, one pulse) | Stage Monitor |
| Tempo readout | Large current bpm, small "/ 132 goal" after it, sparkline underneath | Below goal, at goal (✓ in `--known`), new best | Stage + Coach |
| Tempo sparkline | Last 10 sessions, 2 px `--ink-soft` line, today's point a filled `--known` dot | Rising, flat, falling (no colour change) | Coach |
| KPI tile | Small sheet, mono label over a 22–56 px value, optional ▲ delta in `--known` | Default, highlighted (new best) | Coach |
| Action key | Plex Sans 24 px, 10 px corners, 4 px bottom edge, at least 96 px tall | Rest, hover, pressed (edge gone, 2 px drop), disabled | Hardware Panel |
| Primary key | Same, filled `--ink` with `--sheet` text. Only one per screen. | As above | Hardware Panel |
| Pencil note | Caveat 36 px in `--pencil`, slight −1° tilt, up to 60 characters | Shown, editing (plain text field), empty ("+ note") | Journal |
| Tempo ladder (SES-12) | "Miss −8" and "Clean +4" keys either side of the bpm; "Hold" in pencil after an item marked Tension last time | Rest, pressed, at goal, hold | Hardware Panel |
| Up next | Fraunces 28 px name with chip, on a ruled strip under the sheet | Next item, last item ("Last one") | Journal |
| Toggle chips | Pill chips in a wrapping row (item editor Keys and Technique tags), 44 px tall. Off: `--ink-soft` on `--rule` outline. On: solid `--ink`. A value that isn't valid is struck through in `--alert` | Off, on, invalid | Journal |
| Mode selector | Four large segmented keys: Just Play, Practice, Challenge, Mix. Each shows its Known/Learning split as a bar; Mix shows one neutral `--rule` bar labelled "Any" | Selected uses `--pencil` border | Hardware Panel |
| Library row | One ruled line per item: name, chip, key progress (5/12), tempo / goal, days since played | Default, due ("14 days" in `--alert`), selected | Journal + Coach |

## KPIs and data display

Each KPI has one home screen, so the session screen stays a notebook. These come from the success metrics proposed earlier: sessions per week, Learning to Known moves, and tempo gains.

| KPI | Where it shows | Display |
| --- | --- | --- |
| Time left on item | Session | Timer, 128 px |
| Tempo now / goal | Session | Readout + sparkline + Miss −8 / Clean +4 |
| Key progress (5 of 12) | Session (context slot) | KPI tile, mono, 22 px |
| Days since last played | Session (context slot), Library | "Last played 6 days ago" on the sheet; "14 days" in `--alert` when due |
| Minutes played today | Wrap-up | KPI tile |
| Tempo gains this session | Wrap-up | One line per item: "A Dorian 108 → 112 ▲4" |
| Learning → Known moves | Wrap-up, Home | KPI tile and a prompt: "Ready to mark Known?" once tempo has stayed at goal for 3 sessions |
| Sessions this week | Home | 7 small ruled boxes, ticked in pencil. A quiet record, not a streak counter. |
| Library balance | Home | Count of Known vs Learning, and how many are due ("3 due" opens the Due filter) |

Rules for numbers:

- The session screen shows at most three numbers besides the timer: tempo, goal, and one context KPI.
- Always pair a number with its unit or goal ("112 / 132 bpm"), never a bare figure.
- Deltas use ▲ or ▼ plus a sign. Colour backs them up but never carries them alone.
- Sparklines have no axes. Their job is direction, so the exact values live in the item's history view.

## Session screen states

A session moves through eight states. Each one has exactly one primary action, and the four zones never move.

| State | What changes on screen | Primary action | Leads to |
| --- | --- | --- | --- |
| Setup | Mode selector, length (15 / 30 / 45 / 60 min), optional Genre / Technique / Key chip rows (only values in the library), preview of the generated list as ruled lines, with Reshuffle | Start session | Ready |
| Ready | Item sheet appears; timer shows the full item time; action bar shows only Start | Start item (Space) | Playing |
| Playing | Timer counts down. Nothing else moves. Log keys stay visible but secondary. | Done | Time up, Logging, Paused |
| Time up | Timer turns `--learning` with one soft pulse; optional single click sound; log keys lift to full contrast | Pick a log key | Logging |
| Logging | Pressed key stays down; tempo nudge and "+ note" appear for 4 seconds, then it moves on by itself | Nothing needed | Up next |
| Up next | Sheet slides left (250 ms); next item comes in from the right; the key pill shows the new key | Start item | Ready |
| Break | 45 and 60 minute sessions only, once, after the middle item: "Break. Shake out your hands." with a 2:00 countdown in the timer zone and Up next below | Skip break (Space, Page Down) | Ready |
| Paused | Page dims to 40%; "paused" written in pencil over the timer | Resume (Space) | Playing |
| Wrap-up | Sheet becomes a summary: minutes, tempo gains, items ready to mark Known, items due next ("Due next") | Save and finish | Home |

Edge cases:

- **Not enough Learning items for the mode:** Setup says "Only 2 Learning items. Challenge will be 50/50 today." and lets you start anyway.
- **Leaving mid-session:** the session saves as it goes. On return you see "Pick up at item 4 of 7?"
- **Logging with no time left:** if you ignore time-up for 60 seconds the timer counts up in `--ink-soft`, so overtime is recorded and not hidden.

Controls for when your hands are busy. Bluetooth page-turner pedals send arrow or Page keys, so a pedal works with no extra setup.

| Input | Action |
| --- | --- |
| Space | Start / pause |
| 1 / 2 / 3 / 4 | Nailed it / Done / Struggled / Skip |
| ← / → | Miss −8 / Clean +4 bpm |
| Page Down or pedal right | Done, then next |
| Page Up or pedal left | Pause |
| N | Add a pencil note |
| P | Peek at a from-memory score (shows it for the rest of the item) |
| ↑ / ↓ | Scroll an open score inside its own area; turn a page of an open chord chart |
| − / + | Zoom an open score (notation or PDF) or chord chart |
| C / S | Open or close the chord chart / the score (CHD-2) |
| D | Show or hide the chord diagrams on an open chart (CHD-4) |
| A | Start or stop autoscroll on an open chart (CHD-5) |
| , / . | Autoscroll slower / faster, 10% a step (CHD-5) |
| F | Open or close Focus on an open score, PDF or chord chart (NOT-12) |
| Esc | Close Focus |

### The score on the sheet (NOT-9)

With the score open, the item's lines (chip, name at 48 px, warm-up, focus, key at 22 px) close up into one row at the top of the sheet, tags and pencil-note links step aside until it closes, and the score takes the rest of the sheet. A long score scrolls inside that area only; the page and the other three zones never move. During playback the area follows the cursor. "−" and "+" on the score row zoom 75 / 100 / 125 / 150% (remembered on this device), always drawn to the sheet's width.

A PDF score (NOT-10) sits in the same area: its pages stack one under another at the sheet's width, each with a hairline `--rule` outline. There is no Play key; the score row says "PDF: no playback" in `--ink-soft` at 22 px instead.

### The chord chart on the sheet (CHD-2)

A song with a chord chart opens with it showing, in the same area as a score, with the item's lines closed up as for a score. "Chart" and "Score" keys sit on the chart's row (Score only when the song also has one); C and S switch between them, and pressing the open one's key again closes it. Chords are 28 px bold (700) above the syllable they start on, lyrics 28 px Medium (500), section labels and comments 22 px small caps in `--ink-soft`; zoom (75–150%, remembered on this device apart from the score's) never takes the chords or words below 22 px. The item name stands in for the chart's title. With a capo, one 22 px `--ink-soft` line above the first section says "Capo 2 · shapes in G, sounds in A" (CHD-3); the chords are always the shapes to finger, in the key this entry is played in. A repeated `{chorus}` shows its label and its chords in a row, not the words again.

The chart flows into as many columns as fit a full lyric line at stand size (one on a laptop sheet, two on a wide screen), and the columns flow into pages to the right. ↑ and ↓ (or a pedal in arrow mode) turn one page; the row says "Page 2 of 5" at 22 px beside the ↑ and ↓ keys. A line never splits across columns or pages. Chord diagrams (CHD-4) open the first page: one per chord in the song, in order of first use, each with its name at 28 px bold above a fretboard grid (open strings as rings, muted ones as crosses, barres as bars, "5fr" at 22 px when it sits up the neck) and a slash chord's bass note named under it at 22 px. A chord with a second voicing has a hairline `--rule` outline and shows the next voicing when tapped. A chord with no shape says "No diagram". Nothing moves until a page is turned, the page itself never scrolls, and Page Down / Page Up keep their session meanings (Done then next, Pause).

Autoscroll (CHD-5) is off when an item opens. "Autoscroll" (A) on the chart's row starts it: the chart becomes one tall column, starting from the line at the top of the page in view, and glides down so its last line comes into view as the song ends (the chart's `{duration}`, else the length typed in the editor, else 3:30). While it runs, the row shows "Speed 100%" at 22 px between ‹ and › keys (, and . from the keyboard, 50–200% in 10% steps, remembered on the song) in place of the page count; ↑ and ↓ still move it a page. Only the chart area moves. Logging, pausing or moving on stops it, and resuming does not restart it. Stopped, the chart stays as one column and ↑ / ↓ move it a page at a time. With reduced motion it turns a whole page at a time, as often as gliding would cover one.

### Focus (NOT-12)

With a score, PDF or chord chart open, a "Focus" key sits on its row (F from the keyboard). Focus asks the browser for fullscreen on the whole app and, where that's missing or refused (iPhone Safari), covers the window as a fixed overlay that looks the same. The top bar and readouts step aside: the open sheet runs the full window width with a 16 px margin, down to one slim bar along the bottom where the action bar sits.

The bar holds, left to right: Exit focus; the item name (Plex Serif 28 px, cut short with "…") and key at 22 px; the timer at 40 px; the tempo at 32 px ("bpm" at 22 px in `--ink-soft`); the sheet's own row (Play, "PDF: no playback" or "Page 2 of 5", then − / + zoom); then Nailed it, Done, Struggled, Skip, Done the one primary key. Keys are 56 px tall at 22 px with 16 px between them. **This is Focus's one exception to the 96 px action key rule**: the bar trades key height for sheet height, and keeps the 22 px floor. Diagrams, Autoscroll and the chart's ↑ / ↓ live on their keys (D, A, ↑ / ↓) in Focus. Below 1280 px wide the bar drops "bpm", the zoom percentage, the key and the word "focus" on Exit; the item name gives way first.

Time up turns the bar's timer `--learning` with its one pulse; Logging puts −8 / +4 beside the tempo; Paused dims the sheet and timer to 40% with "paused" in pencil over the timer. Focus zooms 75–200%, remembered on this device apart from the sheet's zoom. Esc, F or Exit focus gives the four zones back exactly as they were. Moving on keeps Focus open if the next item has a score or chart; otherwise, and at the break and wrap-up, it closes. Opening and closing are cuts.

## Accessibility at a distance

The test for every session-screen change: put the laptop on the stand at 70% brightness, sit 1.5 m back with the guitar, and read the screen in one glance.

- **Size:** timer and tempo at least 56 px, the item name at least 48 px, nothing that needs reading below 22 px. Only Medium or heavier weights on the session screen.
- **Contrast:** at least 7:1 for session readouts (WCAG AAA) and 4.5:1 for everything else. `--ink` on `--sheet` is 12.7:1 in Paper and 13.1:1 in Stage.
- **Targets:** action keys at least 96 px tall and 160 px wide on the session screen (Focus's slim bar is the one exception: 56 px keys, NOT-12), and at least 44 px elsewhere. Keep at least 16 px between keys so a quick tap doesn't hit the neighbour.
- **Fixed positions:** the action bar order never changes, so your hand learns it.
- **More than colour:** status, deltas and time-up each also use an icon, word or shape.
- **Hands-free:** everything in a session works from the keyboard or a page-turner pedal (see the controls table). Focus shows as a 3 px `--pencil` ring.
- **Motion:** only at transitions, 250 ms or less. With reduced motion turned on, slides become cuts and the time-up pulse becomes a colour change only. Exception: chart autoscroll (CHD-5) glides the chart area only, and with reduced motion turns a page at a time instead.
- **Screen stays on:** ask for a screen wake lock while a session runs, so the laptop doesn't sleep mid-scale.
- **Sound is optional:** a time-up click is off by default and never the only cue.
- **Glare:** for evening practice, turn on Dark mode in Settings. Avoid pure white; `--sheet` is slightly warm and matte.

## Voice and copy

Write like a good teacher's notes in the margin: short, specific, musical, never cheerleading.

| Write | Not |
| --- | --- |
| Nailed it +4 | Awesome job! 🎉 |
| Clean at 112. Try 116 next time. | Great progress, keep it up! |
| A Dorian hasn't come up in 14 days. | You have overdue items. |
| Ready to mark Known? 3 sessions at goal. | Congratulations, you unlocked a level! |
| Only 2 Learning items. Challenge will be 50/50 today. | Error: insufficient items for selected mode. |

- Use musicians' terms: bpm, key, octave, position, alt picking. Avoid app words like "tasks" or "entries".
- Buttons say what happens: Start item, Save and finish, Reshuffle.
- Pencil notes are yours. The app only writes into the pencil voice when it's suggesting a next tempo.

## Sources

Inspiration for the borrowed elements, from the style review: [The Metronome by Soundbrenner](https://apps.apple.com/us/app/id1048954353), [Seconds Pro](https://apps.apple.com/us/app/seconds-pro-interval-timer-for-hiit-tabata/id363978811), [Teenage Engineering OP-1](https://teenage.engineering/products/op-1/original/overview), [WHOOP design breakdown](https://www.925studios.co/blog/whoop-design-breakdown), [Guitar Practice Journal](https://apps.apple.com/app/id6760229653).
