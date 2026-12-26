# Drafts of the game kit

These patches belong to issue #257. They hold code that no app uses yet. This branch is not for a merge.

- `docs/game-kit/kit.patch`: `packages/app`, the generator of `firestore.rules`, the scripts and the browser checks.
- `apps/<app>/draft.patch`: the draft views of one game. Its content follows the license of the app.

## Use

- Cut a branch from `origin/dev`: `git switch -c drafts --no-track origin/dev`.
- Get the patches: `git fetch origin claude/peaceful-mayer-tzmvce && git checkout FETCH_HEAD -- docs/game-kit 'apps/*/draft.patch'`.
- Put the code in place: `git apply docs/game-kit/kit.patch apps/*/draft.patch`, then `npm install`.
- Delete the patches. `drafts/README.md` lists the checks.

The patches fit commit 92e45677 of `dev`. If `git apply` fails on a newer `dev`, use `git apply --3way`.
