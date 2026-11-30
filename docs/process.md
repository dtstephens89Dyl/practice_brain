# Development and deployment process

How work moves from an idea to the live app. The goal is a `main` branch that always holds exactly what is deployed, and a deploy that only ever happens by merging into `main`.

## The rules

1. **`main` is production.** Vercel deploys `main` to the production URL and nothing else. Nobody pushes to `main` directly; every change arrives through a pull request.
2. **Every branch starts from the latest `main`, and every PR targets `main`.** No stacking one story's PR on top of another story's branch. A PR merged into anything other than `main` never reaches the live app, and that is how 29 MVP stories ended up missing from `main`.
3. **One story, one branch, one PR.** Name the branch after the story (`gen-6-key-filters`) and title the PR `GEN-6: Filter a session by key`. Keep PRs small enough to review in one sitting.
4. **CI must be green before merging.** CI runs typecheck, lint, unit tests, the build and the Playwright E2E tests on every PR.
5. **Try it on the preview before merging.** Vercel builds a preview URL for every PR. Open it, use the change the way you would at the music stand, then merge.
6. **Merge with "Squash and merge".** One commit per story on `main`, named after the story, so the history reads as a changelog and any story can be reverted on its own.
7. **Delete the branch after merging.** GitHub can do this automatically.

## When a story depends on another

Merge the first story into `main`, then branch the second from the updated `main`. If the second has to start before the first merges, branch from the first, but keep the PR **targeting `main`**: its diff shows both stories until the first merges, then shrinks to its own changes. Never change a PR's base to another feature branch.

## Keeping open PRs up to date

"Squash and merge" turns a story's commits into one new commit on `main`. Any open branch that started from the old `main`, or from that story's branch, still holds the original commits, so GitHub shows a merge conflict after every merge even when nothing really clashes.

1. **One story PR open at a time.** The next story is built on a local branch while the open PR is reviewed, but its PR only opens after the open one merges. Two open PRs that touch the same files will conflict as soon as one is squash-merged, even when they were up to date a minute earlier.
2. **Right after a PR merges, bring the next branch up to date, then open its PR:** `git fetch origin main && git merge origin/main`, keep the branch's side for its own story's files, run typecheck, lint and tests, and push. Merge, don't rebase, so nothing is force-pushed. Claude does this as soon as it sees the merge.
3. **Merge chained PRs in order.** A PR that says "branched from #NN" merges after #NN.
4. **Before reviewing a PR, check it says "No conflicts with base branch".** If it doesn't, ask for the update in step 2 rather than resolving it in the GitHub editor.

## Story lifecycle

1. **Write the story** in `docs/user-stories.md` with acceptance criteria and named tests, and open a GitHub issue with its ID.
2. **Branch** from `main`: `git switch main && git pull && git switch -c gen-6-key-filters`.
3. **Build** test-first, as in CLAUDE.md. Run `npm run typecheck`, `npm run lint` and `npm test` locally.
4. **Open the PR into `main`.** List each acceptance criterion as a checked box and write `Closes #NN`. Update the docs in the same PR if behaviour changes.
5. **Review:** CI green, preview checked.
6. **Squash and merge.** Vercel deploys `main` to production within a few minutes, and the issue closes.
7. **Smoke-test production:** open the live URL, then start and finish a short session.

## Releases and rollback

- Every merge to `main` is a release. For a batch of related stories (an epic), tag `main` when the last one lands: `git tag v0.2.0 && git push --tags`, with a one-line note in the GitHub release.
- **Rollback:** in Vercel, "Promote" the previous production deployment (instant). Then revert the bad squash commit on `main` with a PR, so `main` matches what is live again.

## One-time GitHub and Vercel settings

| Where                            | Setting                                                                                                    |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| GitHub, Settings → Branches      | Add a rule (ruleset) for `main`: require a pull request, require the CI check to pass, block force pushes. |
| GitHub, Settings → General       | Allow squash merging only, default to the PR title. Turn on "Automatically delete head branches".          |
| Vercel, Project → Settings → Git | Production branch: `main`. Preview deployments on for all other branches.                                  |
