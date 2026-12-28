# Drafts of the game kit

The plan is [issue 257](https://github.com/gvorbeck/dice-jar/issues/257). All of its work is on the branch `claude/peaceful-mayer-tzmvce`: real code, one branch, up to date with `dev`. The branch is not for a merge. Each step of the plan copies its part into a PR for `dev`.

## Local use

- `git fetch origin`, then `git switch claude/peaceful-mayer-tzmvce` and `npm install`.
- `npm run drafts` builds the drafts and opens a list of them at <http://localhost:4300>. It needs no Firebase and no key. A new tab starts a new record.
- `npm run mb`, `ms`, `kn`, `dg` and `st` (or `:local`) start the live apps from the same branch. They show the old pages until the plan moves a page into its app.
- The drafts have the controls and the HTML, but almost no style. The look of each app comes with the pages (step 5).
- After a change of the code, stop `npm run drafts` and start it again.

## Content

- `packages/app`: the shared interface, controls, section list and record page. `draft.tsx` opens a draft without Firebase.
- `apps/<app>/src`: the draft views. `apps/<app>/draft/main.tsx` lists the records of the app.
- `apps/<app>/draft/firestore.rules.test.ts`: writes `firestore.rules` from the schemas. Step 2b moves it to `src/`. No check runs it before that step.
- `drafts/`: the list, the shapes and the browser checks.

## State

- Corpseroll, Flatline, Delta Green and Hearthfire: complete. Six sections of Hearthfire in `custom/` are empty components that list their controls.
- Glyph Quest: in progress.

## Checks

- `npm run check`: the main gate. It covers the drafts too.
- `npm run drafts -- --build`, then `node drafts/behavior.js` and `node drafts/html.js`: the browser checks.
- `npx eslint -c drafts/eslint.config.js <view files>`: no raw HTML in a view.
