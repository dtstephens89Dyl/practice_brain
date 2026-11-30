# Practice Brain

A practice manager for guitar. It keeps a library of what you are working on (scales, songs, licks, exercises), builds a balanced session from it, runs that session on a screen readable from a music stand, and shows progress. Built for Dylan first (advanced intermediate, laptop on a music stand); other players and a phone app may come later.

## Read before coding

| Doc | What it holds |
| --- | --- |
| [docs/product-brief.md](docs/product-brief.md) | Problem, MVP scope, what is out of scope |
| [docs/architecture.md](docs/architecture.md) | Stack, repo layout, data model, generator / logging / progress rules |
| [docs/user-stories.md](docs/user-stories.md) | Every MVP story with acceptance criteria, named tests and build order |
| [docs/design-bible.md](docs/design-bible.md) | Colours, type, layout, components, session states, controls, copy |
| [docs/process.md](docs/process.md) | Branches, PRs, previews, deploys and rollback |
| [docs/roadmap.md](docs/roadmap.md) | Releases after the MVP and why they come in that order |
| [docs/user-stories-next.md](docs/user-stories-next.md) | Stories for the releases after the MVP |

The specs in `architecture.md` are the source of truth for behaviour. If a story and the spec disagree, stop and ask rather than guessing.

## Approved stack

TypeScript (strict) · React + Vite PWA · shared plain-TS `packages/core` · IndexedDB via Dexie · hand-written CSS with CSS-variable tokens · alphaTab for notation and tab · Vitest + React Testing Library · Playwright for e2e · Vercel or Netlify. Expo (mobile) and Supabase (accounts, sync) come later.

Do not add Next.js, a backend server, Tailwind or another CSS framework, or a state-management library without asking Dylan first.

## Architecture rules

1. **`packages/core` is pure.** No React, Dexie, DOM or browser APIs. It holds types, the session generator, the session reducer, logging rules, progress maths and scale generation. A future Expo app reuses it unchanged.
2. **One storage layer.** Only `apps/web/src/data/` touches Dexie / IndexedDB. Everything else uses the repository interfaces.
3. **Server-ready records.** Every record has a UUID `id`, `createdAt` and `updatedAt`. Every write bumps `updatedAt`. Deletes are soft (`deletedAt`).
4. **Three simple tables** (`items`, `sessions`, `sessionEntries`) plus `scoreFiles` for score blobs. They map one to one onto Postgres later.
5. **Deterministic logic.** Pass `now` and a seed into core functions; never call `Date.now()` or `Math.random()` inside core.

## Design rules (summary of the design bible)

- Session screen: readable from 1.5 m. Timer 128 px, item name 64 px, tempo 56 px, nothing that needs reading under 22 px. Four fixed zones that never move. No scrolling.
- Action bar is always **Nailed it, Done, Struggled, Skip** in that order. One primary key per screen (solid `--ink`).
- Known / Learning always show a word and icon (● Known, ◐ Learning), never colour alone. Amber `--learning` at most once per screen.
- Nothing moves while the timer runs. Motion only at transitions, ≤ 250 ms, and cuts with reduced motion.
- Everything in a session works from the keyboard and a page-turner pedal.
- Copy is short, specific and musical. No confetti, badges, points or streaks.
- Use only the tokens in `styles/tokens.css`; no raw hex colours in components.

## How to pick up a story

1. Find the next story in the build order in `docs/user-stories.md` (or the GitHub issue with its ID, e.g. `GEN-3`).
2. Create a branch from the latest `main`, named after the story, e.g. `gen-3-weighted-selection`.
3. Write the named tests first, using the exact `it(...)` strings from the story.
4. Implement until all acceptance criteria hold and `npm run typecheck`, `npm run lint` and `npm test` pass.
5. Open a PR **into `main`** titled `GEN-3: Weighted random with staleness rotation`, listing each acceptance criterion as a checked box. Close the issue from the PR.
6. If you change behaviour, update the relevant doc in the same PR.

**Every PR targets `main`; never stack a PR onto another story's branch.** `main` is what Vercel deploys to production. Full process, including previews, merging and rollback: [docs/process.md](docs/process.md).

## Commands

Node 22 (see `.nvmrc`), npm workspaces.

```
npm install
npm run dev          # web app at http://localhost:5173
npm test             # Vitest, all workspaces (core + web)
npm run typecheck    # tsc, strict, every workspace
npm run lint         # ESLint; also enforces core purity and the Dexie boundary
npm run build        # core declarations + web production build
npm run test:e2e     # Playwright, against the production build (apps/web/e2e)
```

CI (`.github/workflows/ci.yml`) runs typecheck, lint, test, build and the Playwright E2E tests on every push and pull request.

## Out of scope for the MVP

Built-in metronome, automatic key cycling, streaks, multiple users / accounts, sharing routines, sync, mobile app. Don't build these without Dylan asking.

## Content rule

Never commit copyrighted tabs or songs. Test fixtures must be written for the tests.
