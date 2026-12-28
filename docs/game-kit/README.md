# Drafts of the game kit

These patches belong to issue #257. They hold code that no app uses yet. This branch is not for a merge.

- `docs/game-kit/kit.patch`: `packages/app`, the generator of `firestore.rules`, the scripts and the browser checks.
- `apps/<app>/draft.patch`: the draft views of one game. Its content follows the license of the app.

## Use

- Cut a branch from `origin/dev`: `git switch -c drafts --no-track origin/dev`.
- Get the patches: `git fetch origin claude/peaceful-mayer-tzmvce && git checkout FETCH_HEAD -- docs/game-kit 'apps/*/draft.patch'`.
- Put the code in place: `git apply docs/game-kit/kit.patch apps/*/draft.patch`, then `npm install`.
- Delete the patches. `drafts/README.md` lists the checks.

The patches fit commit e28efd30 of `dev`. If `git apply` fails on a newer `dev`, use `git apply --3way`.

## Changes to the drafts

- The commit hook refuses the drafts as code: lint does not accept the browser checks. Do not skip the hook. Keep the branch `drafts` local, and save the work here as patches.
- On `drafts`, run `git add -A`. For each app: `git diff --cached -- apps/<app>`, into its `draft.patch`. The rest: `git diff --cached -- . ':!apps'`, into `kit.patch`.

## State

- Corpseroll, Flatline, Delta Green and Hearthfire: complete. Six sections of Hearthfire in `custom/` are empty components that list their controls.
- Glyph Quest `character.tsx`: complete. Nothing in `custom/` but `Legal.tsx`. The legal text is the text of the footer.
- Glyph Quest: `apps/knave/package.json` does not list `@dice-jar/app` yet.
