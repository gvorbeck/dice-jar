# Working in this repo

A monorepo of tabletop RPG character apps. What's here and how it's laid out: [README.md](README.md). Each app's own README says what the app is and where things are in it. Read the code you're changing and its callers before editing. Speak in terse ASD-STE100 style. Use bullet points for steps, and for lists of things to check. Use the present tense. Avoid "we", "I", "you" and "they". Avoid "this" and "that" when it is not clear what they refer to. Avoid "fix", "add", "remove" and other verbs in headings; use nouns instead.

## Tools

CLIs:

- `gh`: GitHub issues, PRs and checks. Cloud sessions allow REST only (`gh api`), not GraphQL.
- `npm` and `node`: every script is in the root `package.json`. `npm run check` is the main gate.
- `firebase` (the `firebase-tools` package, from `node_modules`): emulators and deploys. The app scripts `dev:local`, `test:rules` and `test:e2e` call it. Never deploy by hand. The deploy workflows do it.

MCP servers:

- Rules servers, one per game: `basic-fantasy-rules`, `delta-green-rules`, `knave-rules`, `stonetop-rules`, `mork-borg-rules`. Use the server of the app's own game for any rules question.
- Firebase plugin: project, SDK config and security rules questions, and Firebase documentation search. It reads the live project, so use it for questions and use the `firebase` CLI for emulators.

## Rules

- Make the smallest change that fully works. Reuse what's in `packages/` and the app's own `src/lib`, `src/rules`, `src/model` before writing anything new. No abstractions, options, wrappers or "for later" code nobody asked for. Use ponytail skills where appropriate.
- A PR may change more than one app, for example to move shared code into `packages/` and switch every app to it. A workflow still labels each PR with the name of every app it touches.
- Apps look different and play different games, but they work the same way: one mechanism per job (loading live data, saving, dice, errors, routing, state), written so the code reads as one hand's. Before writing a mechanism, find how the other apps do it. If one already has it, use it; if the others differ from each other, say so and ask which is the standard. A new app-local wrapper around a shared package (for example a second dice helper beside `@dice-jar/dice`) is the same mechanism written twice: call the package directly.
- An app never imports from another app. Code used by two apps moves to `packages/`, and the same PR switches every app that has its own copy over to it and deletes the copy; code used by one stays in that app.
- A change in `packages/` must pass the checks of every app that uses it.
- UI: React Aria Components, the shared UI components and the CSS tokens. No inline styles, no new hex colors, no other UI or CSS library. Add a token if one is missing. New class names are BEM, and a component two apps need is headless and goes in `packages/`: [docs/css-naming.md](docs/css-naming.md). Styles and tokens are never shared.
- Ask before adding a dependency. The same dependency has the same version in every workspace.
- Delete code your change leaves unused. `npm run knip` fails on unused files, exports and dependencies.
- Name the change before it starts: what it does, why, and how success is known.
- One hat at a time: a change is structure or behavior, never both.
- No wandering: an adjacent bug is the next change. The report names it.
- Delete code and docs that do not serve the goal.
- Bug fix: fix the root cause in the shared code, not at each caller.
- Props: required when every caller has the value. Exact props, no spread. Stable keys.
- Before a task, check open PRs and recent merges for overlap. Before a large task, ask what the change must do and must not touch.
- Game rules come from the book. Before writing or changing rules logic or rules data, look it up with that app's rules MCP server (`<game>-rules`; each app's README names its server) and cite the page in the test or comment. Never use another game's server for it. If the app's server isn't connected, stop and say so.
- A known limit gets a comment: `// shortcut: <the limit>, <when to upgrade>`.
- Comments say why, in one line. No comments that repeat the code.
- A coverage floor only goes up. A new app starts at or above delta-green's floor (lines 81, statements 79, branches 73, functions 84).
- Never skip a hook (`--no-verify`), disable a lint rule inline, or lower a threshold to get a change through. Fix the cause or ask.
- Licensing: the root `LICENSE` is MIT and covers everything except a directory with its own `LICENSE` or `NOTICE`. An app's game content follows the game's license, not MIT. Never commit book text or other licensed material to the root or `packages/`; ask the owner what an app's `NOTICE` must say.
- An agent commits and pushes its own branch without asking. Never push `dev` or `main`. Always ask before a merge. Open a PR only when asked.
- Commits are always made as gvorbeck: author and committer are the user, with no agent name or trailer.
- Before a push, run `/code-review` and fix every finding. Repeat until `/code-review` finds nothing. Never push before that.
- Cut a branch from `origin/dev` with `--no-track` (`git switch -c <name> --no-track origin/dev`). Without it Git makes the new branch track `dev`, and a plain push then lands its commits on `dev` with no PR. The `pre-push` hook refuses any branch other than `dev` pushing onto `dev`. After creating a branch, `git status -sb` must not show `...origin/dev`.
- Never create a git worktree. The owner does one change at a time in a local checkout, and runs cloud sessions for parallel work. Do one change at a time on one branch in this checkout. If a second change is ready while the first is uncommitted, finish and report the first, and commit it before starting the second.

## Test-first loop

Every production change follows this loop.

- Write a test first. It fails for the expected reason. Read the failure message to confirm.
- Write the smallest code that passes.
- Refactor only when the suite is green.
- One change per commit. Structure and behavior go in separate commits.
- Where the test goes:
  - logic: `*.test.ts` next to the file;
  - `firestore.rules`: the app's `test/firestore.rules.test.ts`;
  - anything a player clicks through: the app's `e2e/`.
- No test is possible for docs and config. Name the check before the work starts, for example `prettier --check` or a script from the README. Run it after.
- The loop does not replace "Done means". The tests of the loop feed `npm run check`, `test:rules` and `test:e2e`.

## Cloud sessions

- A cloud session works on the branch the session names. If the session names none, cut one from `origin/dev` with `--no-track`.
- A cloud session opens no PR unless asked.
- A cloud session uses `gh api` (REST) for GitHub. GraphQL is refused.

## Reports

- A check passes only when it ran in this session and exited 0. The report names the command.
- Run finished UI work in a real browser before calling it done. Playwright is in cloud sessions.
- A commit message and a PR text say what changed and why, in plain words. They follow the style rules at the top of this file.
- No PR text, comment or commit names an AI tool. This includes footers, trailers and session links.
- To answer a review comment: say what changed and name the commit, or say why nothing changed. Resolve a thread only after the fix is pushed.

## READMEs

Each app's README is written the same way, so a reader finds the same thing in the same place in every app.

- Sections, in this order: the app's name with a short summary (what it is, which game, where it runs, accounts or none, and its `Rules MCP server:` line), `What's in it`, `Routes`, `Stack`, `Running locally`, `Where things are`, `Data`, any app-specific sections, `Deploying`, `Legal`. Leave out a section that doesn't apply. Never rename one.
- A README says what is true and stays true. Work that is planned, one-time or has a date (a first release, a cleanup, a known gap, App Check enforcement) goes in "Planned work" below, and is deleted from there when done. A README never carries a to-do list.
- An app-specific section is for something lasting that only that game or app has (delta-green's Discord bot). If two apps have it, it is not app-specific: it goes in every README, or in `docs/` if the steps are shared. Step-by-step runbooks for admin scripts go in the app's `MIGRATION.md`, like stonetop's.
- Voice: plain words, present tense, short sentences, "you" for steps. Explain a technical term the first time it appears. No em dashes, no "not X, but Y", no badges, emoji, banners or sales words.
- Facts only. Every route, field, script, secret name and project ID is checked against the code or the deploy workflow. List only scripts that are in the app's `package.json`. `Legal` says what the app's `LICENSE` or `NOTICE` says.
- Say a thing once. Steps that several apps share (budget shut-off, App Check, Firebase project setup) live in `docs/`, and a README links to them. Never copy them into an app.
- A change to an app's routes, scripts, secrets, data shape or deploy updates its README in the same PR.
- The root README covers the repo, not an app. It follows the voice rules, not the section list.

## Branches and releases

- `main` is production and deploys. Never work on it. Work happens on `dev`, or on a branch cut from `dev` for bigger changes. If you find yourself on `main`, switch before editing anything.
- Fixing review comments on an open PR: work on that PR's head branch (`gh pr view <n> --json headRefName`), not a new one, so the fix lands in the PR. For a release PR that branch is `dev`. Update it first (`git pull --ff-only`), since a local `dev` can lag.
- Changes reach `dev` by PR (or a direct push by the user), and reach `main` only by a PR from `dev` merged with a merge commit, never squash. Nothing is live until that release PR merges.
- A field added or removed takes two releases: one that allows it in `firestore.rules`, a later one that uses it. Plan the change as two PRs through `dev` and `main`.
- When you finish, tell the user what is ready to commit and on which branch. The workflow they follow is in [README.md](README.md) under "Working on a change".

## Done means

- `npm run check` passes at the root (format, lint, unused code, the `scripts/` tests, then types and unit tests with coverage in every workspace).
- If you touched an app's `firestore.rules`, `src/lib`, `src/pages` or Functions, or anything in `packages/`, `npm run test:rules` and `npm run test:e2e` pass for every affected app (`npm run test:rules -w apps/<app>`). Both need Java 21 on `PATH`.

## Things that trip people up

- An app's `functions/` is deployed by Firebase on its own, so it keeps its own `package.json` and lockfile and is not an npm workspace. It imports shared code by relative path and esbuild bundles it in. It does not bundle `@dice-jar/*` packages (`--packages=external`), so nothing the Functions import from the app may import them; the Functions build fails if its output mentions one. See delta-green's `functions/package.json` and the Functions steps in its deploy workflow.
- Saves are diffs against what the tab last read. Shared save code takes a document reference from the app and never builds a path. Never write a whole document, or you'll overwrite changes from another device.
- Firestore rules deploy before the build, and open tabs keep running the old build. Adding or removing a field takes two releases.
- E2E tests click a radio's or checkbox's `label.choice`; React Aria hides the input itself.

## Bringing an app in

Copy the app to `apps/<app>/` as it is, without `.git`, `node_modules`, `dist` or `.env`. Then, in this order (rehearsed with delta-green: every check passed afterwards):

1. Delete the app's own `eslint.config.js`, `knip.jsonc`, `AGENTS.md`, `CLAUDE.md`, `.github/` and `package-lock.json`. The root versions replace them. Its deploy workflow is moved into the root `.github/workflows/` by hand, not copied.
2. Run `npx prettier --write apps/<app>` once. It goes in the same commit as the copy, because the hooks refuse unformatted files.
3. Remove `@eslint/js`, `eslint-plugin-jsx-a11y`, `eslint-plugin-react-hooks`, `globals` and `typescript-eslint` from the app's `package.json`. They live in the root, and knip fails on them otherwise. Then `npm install` at the root.
4. Add the app, and its `functions/` if it has one, to `knip.jsonc`. The `functions/` entry must include `src/**/*.test.ts`, or knip reports its tests and the exports they use as unused.
5. Install the Functions dependencies: `npm ci --prefix apps/<app>/functions`.

An app is ready when all of these are true:

- Its `check`, `test:rules` and `test:e2e` pass.
- It has a workspace entry in `knip.jsonc` (and one for its `functions/`, if it has one).
- It has a coverage floor, at or above delta-green's.
- Its Dependabot entries exist (its `functions/` directory, if it has one).
- Its Firebase project has every step in [docs/firebase-project.md](docs/firebase-project.md) done, and its column in the table at the end of that file is filled in. The deploy can't do those steps itself, and a missing one fails the first deploy after the rules are already live.
- Nothing in it imports from another app.
- Its README follows the rules in "READMEs" above.
- It has an `apps/<app>/LICENSE` or `NOTICE` stating the terms its game content is under, and its `package.json` `license` field matches (`SEE LICENSE IN LICENSE` if the terms are custom).
- Every page's footer is `<DiceJarFooter>` from `@dice-jar/browser`: it shows "Another app pulled from the Dice Jar", then the app's own legal text as its children. `scripts/apps.test.js` fails without it; the dice-jar landing page is the exception.
- Every page has a `lang` attribute, a unique `<title>` and a description. Pages of link-only games (`/g/...`) are `noindex`, since a game is unlisted, not secret.
- Its e2e tests run the automated accessibility check (axe) on every page. The first app in adds `@axe-core/playwright` (ask the owner first) and the helper moves to `packages/` when a second app needs it.
- Perform an audit using the MCP server dedicated to the game's ruleset to make sure the game's rules are properly implemented.

## Planned work, and who raises it

Each item is an open GitHub issue, and this list points at it. When an import finishes, when the owner asks what is next, and at the start of any session in this repo, say which of them are now due (an item with a date is due once that date has passed). Do not wait to be asked. Delete an item here when its issue closes.

- **Stonetop App Check enforcement (due 2026-12-16):** [#147](https://github.com/gvorbeck/dice-jar/issues/147) has the metrics so far, the console steps and the bar for enforcing. When it is due, ask the owner to read the counts in the Firebase console.
- **bfrpg known rules gaps:** [#89](https://github.com/gvorbeck/dice-jar/issues/89) to [#95](https://github.com/gvorbeck/dice-jar/issues/95). Look the rule up with `basic-fantasy-rules` and cite the page when fixing one.
- **Finish sharing the save code across the apps:** [#146](https://github.com/gvorbeck/dice-jar/issues/146). Still different, and left alone on purpose until a problem shows: stonetop's steading lists (arrays merged by id inside the game document; moving them to maps keyed by id is a second data migration), its sheet reader `parseCharacterData` (tolerant, hand-written), and restore (online only, by design). Styles and tokens stay per app on purpose: each app is its own property with its own look, so they are never moved to `packages/` or made to match another app. Only headless components (behavior and markup, no CSS) are shared: [docs/css-naming.md](docs/css-naming.md).
- **bfrpg `characterMigration.ts`:** [#148](https://github.com/gvorbeck/dice-jar/issues/148). The release that stops writing `settings.version` removes the field from each document as it is opened. Delete `characterMigration.ts` only after the migration has run on production and `npm run audit-backup` on a fresh backup reports 0 left to migrate.
