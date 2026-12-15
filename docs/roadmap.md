# Roadmap after the MVP

The MVP (30 stories, FND-1 to NOT-4) is done. This round comes from two sources:

- **Dylan's notes after using the app** (13 items, answered 2026-11-30 with the recommended defaults).
- **Seven practice-research ideas Dylan marked Yes** on the [research review](https://claude.ai/artifact/LBPEPyUgbXi1WkSi1h5BjR): A focus line, B problem spots, C tempo ladder and clean tempo, D review dates that stretch, F warm-up and break guardrails, G from-memory check, H two-line wrap-up.

Every story, with acceptance criteria and named tests, is in [user-stories-next.md](user-stories-next.md). Each release is a GitHub milestone, and each story is an issue. Work follows [process.md](process.md): one branch per story from `main`, one PR into `main`, and each merge deploys.

## Releases

| Release | Theme | Stories | Source |
| --- | --- | --- | --- |
| **0.2 Tidy the basics** | Fix what got in the way on first use | FND-5, LIB-6, LIB-7, LIB-8, LIB-9, LIB-10, NOT-5, FND-6 | Feedback 1, 3, 7–10, 13 |
| **0.3 Practise with intent** | Make every slot about one thing | SES-9, SES-10, GEN-6, SES-11 | Research A, H, F, G |
| **0.4 Smarter sessions** | A generator that knows keys, due dates and filters | GEN-7, GEN-8, NOT-9, GEN-9, GEN-10 | Feedback 7, 11; research D |
| **0.5 See real progress** | Clean tempo, total time, and a Progress tab | SES-12, PRG-5, PRG-6, PRG-7, PRG-8, PRG-9 | Feedback 2, 4; research C |
| **0.6 Problem spots** | Turn the bars that go wrong into their own items | NOT-6, NOT-7, NOT-8 | Research B |
| **Added: PDF scores** | Sheet music that only exists as a PDF, on the stand | NOT-10 | Dylan's request, 2026-12-01 |
| **0.7 Chord charts** | Play songs from a chord chart on the music stand | CHD-1, CHD-2, CHD-3, CHD-4, CHD-5, CHD-6 | Dylan's request, 2026-12-14 |
| **Added: Focus view** | Blow the score, PDF or chord chart up to fill the screen in a session | NOT-12 | Dylan's request, 2026-12-15 |
| **Later: Account and sync** | Sign in, and the same library on every device | ACC-1, ACC-2, ACC-3 | Feedback 3 |

### Why this order

1. **0.2 first** because it is small, it fixes the things Dylan noticed straight away, and later stories build on its fields: genre and tags feed the 0.4 filters, and keys feed key cycling. The backup export (FND-6) comes before any bigger change to the data model, so there is always a way back.
2. **0.3 next** because each story is about one story's work, needs no new rules in the generator, and changes how a session feels right away.
3. **0.4 groups every generator change** (key cycling, review dates, Mix mode, filters), so `architecture.md`'s generator spec and its tests are reworked together rather than four times.
4. **0.5 comes after 0.4** because clean tempo and the Progress tab read the logging rules that 0.3 and 0.4 change (warm-up entries, tension, review dates).
5. **0.6 is the biggest piece of notation work** (bar selection and looping in alphaTab). It comes last, so it lands on a stable data model.
6. **NOT-10 (PDF scores)** was asked for after 0.6 and built on its own while other work was paused. It adds pdf.js (`pdfjs-dist`) next to alphaTab, and nothing else depends on it.
7. **0.7 Chord charts** comes after the PDF score work (NOT-10) and before Account and sync. It adds one text field to items and no dependency, and the parser, transposer and diagram data live in core so a later mobile app reuses them.
8. **NOT-12 (Focus view)** was asked for once 0.7 was built and is built on its own. It changes only the session screen (no core, data model or dependency change), so it slots in before Account and sync.
9. **Account and sync** waits for a go-ahead: it adds Supabase, which is in the approved stack as "later", and a hosted service with its own account. FND-6 covers the fear of losing data in the meantime.

## How the feedback maps to stories

| # | Note | Decision | Story |
| --- | --- | --- | --- |
| 1 | One theme, optional dark mode | Paper only, plus a "Dark mode" switch (Stage colours), off by default. "Match system" removed. | FND-5 |
| 2 | Total minutes, milestones | Time on logged items incl. overtime, all-time and this week. One quiet line at 10, 25, 50, 100 h, then every 100 h. No badges. | PRG-6, PRG-7 |
| 3 | Persistent account | Backup export/import first; sign-in and sync as its own epic later. | FND-6, ACC-1–3 |
| 4 | KPI dashboard | Per-item current, top (clean) and target tempo with % of goal; headline average % of goal; counts and minutes per type; new Progress tab. | PRG-5, PRG-8, PRG-9 |
| 5 | Click at time up | Answered: optional click at 0:00, not a metronome. No change. | — |
| 6 | Practice split | Answered: Known/Learning share of 5-minute slots per mode. No change. | — |
| 7 | Scales include all keys | New scales start with all 12 keys; the key moves on after each session (key cycling). | LIB-10, GEN-7 |
| 8 | Songs Major or Minor | Required Major/Minor on songs, shown with the key. | LIB-7 |
| 9 | Flats and sharps | Key picker with 17 spellings, ♯/♭ symbols everywhere. | LIB-6 |
| 10 | Pre-loaded technique tags | 14 preset chips, own tags still allowed. | LIB-8 |
| 11 | Setup: randomize, genre, technique, keys | Mix mode, plus genre, technique and key filters. | GEN-9, LIB-9, GEN-10 |
| 12 | Import notation for scales | Answered: generated scales already cover it. No change. | — |
| 13 | Import songs | Already one file per item; add bulk import. | NOT-5 |

## Scope changes this round

- **Automatic key cycling** was out of scope for the MVP. GEN-7 brings it in, so the out-of-scope lists in `CLAUDE.md` and `product-brief.md` change in that PR.
- **The 14-day stale rule** is replaced by per-item review dates (GEN-8). GEN-3's tests change with it.
- **Ready to mark Known** and **tempo gains** move to clean tempo (PRG-5), so a hopeful nudge never counts as progress.
- **Still out of scope:** built-in metronome, streaks, sharing routines, recordings (research K, marked No), mobile app.

## Data model changes

All of these stay inside the existing tables. Each lands in `architecture.md` with the story that adds it.

| Record | New field | Story |
| --- | --- | --- |
| Item | `tonality?: 'major' \| 'minor'` (songs) | LIB-7 |
| Item | `genre?: string` | LIB-9 |
| Item | `focus?: string` (≤ 80 chars) | SES-9 |
| Item | `fromMemory?: boolean` | SES-11 |
| Item | `rotateKeys?: boolean` | GEN-7 |
| Item | `intervalDays?: number`, `dueAt?: ISODate` | GEN-8 |
| Item | `parentId?: UUID`, `bars?: { from: number; to: number }` | NOT-6 |
| SessionEntry | `focus?`, `warmUp?`, `tension?`, `peeked?` | SES-9, GEN-6, SES-11 |
| Session | `reflection?: { better?: string; next?: string }` | SES-10 |
| Session | `mode` gains `'mix'`; `filters?: { genres, tags, keys }` | GEN-9, GEN-10 |
| Item | `score` gains `{ kind: 'pdf', fileId, fileName }`; `scoreFiles.format` gains `'pdf'` | NOT-10 |
| Item | `chart?: { source, capo?, voicings?, scrollSpeed?, durationSeconds? }` | CHD-1 to CHD-5 |
