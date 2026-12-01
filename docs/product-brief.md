# Practice Brain: Product Brief

_Approved by Dylan on 2026-11-29._

## Problem

Practising guitar well means rotating through a lot of material: scales in every key, songs, licks, exercises. It is hard to remember what you played last week, what is getting stale, and whether tempos are actually going up. Practice drifts towards the same comfortable things.

## Who it is for

Dylan first: an advanced intermediate guitarist practising at home, with a laptop on a music stand. Other players may use it later, and a phone app may follow, so the design keeps both doors open without building for them yet.

## What the app does

Practice Brain keeps a library of what you are working on, builds a balanced practice session from it, runs that session in a screen you can read from the stool, and shows whether you are getting better.

## MVP scope

### 1. Practice library
- Add, edit and remove items: scales, songs, licks, exercises.
- Tag each item **Known** or **Learning**, and move it between the two.
- Track the current key(s) and tempo for each item, plus a target tempo for Learning items.

### 2. Session generator
- Choose a mode:
  | Mode | Known | Learning |
  | --- | --- | --- |
  | Just Play | 100% | 0% |
  | Practice | 60% | 40% |
  | Challenge | 20% | 80% |
- Choose a session length: 15, 30, 45 or 60 minutes.
- The app builds a weighted random set list from the library.
- Items you haven't played lately move up the list, so nothing goes stale.
- Preview the list and reshuffle before starting.

### 3. In-session view
- One item at a time, in large type you can read from the music stand: name, key, current and target tempo, and time left.
- Log each item as **Nailed it**, **Done**, **Struggled** or **Skip**, and nudge the tempo up or down.
- Add a short pencil note to an item.
- Works hands-free from the keyboard or a Bluetooth page-turner pedal.
- Whatever you log updates the item for future sessions.

### 4. Progress KPIs
- Sessions per week.
- Tempo gains on Learning items.
- Items moved from Learning to Known, with a "Ready to mark Known?" prompt.

### 5. Notation and tab (alphaTab)
- Attach an optional score to any item: type it in alphaTex, or import a Guitar Pro (.gp, .gpx, .gp3, .gp4, .gp5) or MusicXML (.musicxml, .xml, .mxl) file from your own collection.
- Generate scale notation and tab by scale, key and position.
- Play the score back at the item's current tempo with a following cursor.
- The app never ships copyrighted tabs. Song files come from the player's own collection.

## Not in the MVP

A built-in metronome, streaks, accounts for other players, and sharing routines. Accounts and sync (Supabase) come when other players arrive. A mobile app (Expo) comes after the web app.

## Success measures

- Dylan uses it for most practice sessions in a week.
- Learning items show steady tempo gains over a month.
- Items move from Learning to Known.
- No item goes more than 14 days without coming up, unless it is deliberately parked.

## Design

The look and feel is set in [design-bible.md](design-bible.md): a practice notebook with big stage-monitor readouts, a light theme with an optional dark mode, and chunky action keys.

## Technical direction

See [architecture.md](architecture.md). In short: TypeScript everywhere, React + Vite as an installable web app (PWA), a shared plain-TypeScript core package, IndexedDB through Dexie on the device, Vitest for tests, hosted free on Vercel or Netlify. No backend for now, but the data layer is ready for Supabase.
