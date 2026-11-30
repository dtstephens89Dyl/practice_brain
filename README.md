# Practice Brain

A practice manager for guitar. Start with [CLAUDE.md](CLAUDE.md) and the specs in [docs/](docs/).

```
npm install
npm run dev     # http://localhost:5173
npm test
```

## Deploying to Vercel

`vercel.json` at the repo root holds the build settings. In the Vercel project, leave **Root Directory** empty (the repo root) so the whole workspace installs and `vercel.json` is read; the build output is `apps/web/dist`.

Production deploys from `main` only; every change goes through a PR into `main` with a Vercel preview. See [docs/process.md](docs/process.md).
