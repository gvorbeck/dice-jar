# Repo rules

A monorepo of tabletop RPG character apps. The layout is in [README.md](README.md). Each app's README says what the app is and where things are in it. Read the code you change and its callers before editing.

## Style

- Write in terse ASD-STE100 style.
- Use bullet points for steps and for lists of things to check.
- Use the present tense.
- Avoid "we", "I" and "they".
- Avoid "this" and "that" when it is not clear what they refer to.
- Use nouns in headings. Avoid verbs such as "fix", "add" and "delete".

## Tools

CLIs:

- `gh`: GitHub issues, PRs and checks. Cloud sessions allow REST only (`gh api`), not GraphQL.
- `npm` and `node`: every script is in the root `package.json`. `npm run check` is the main gate.
- `firebase` (the `firebase-tools` package, from `node_modules`): emulators and deploys. The app scripts `dev:local`, `test:rules` and `test:e2e` call it. Never deploy by hand. The deploy workflows do it.
- `gcloud` (the Google Cloud CLI): one-time Firebase project setup ([docs/firebase-project.md](docs/firebase-project.md)): service accounts, roles, keys and APIs. Cloud sessions have it but are not signed in to the owner's account, so the owner runs these steps.

Commands:

- `npm run dj`, `dg`, `st`, `bf`, `kn`, `mb` and `ms` start the dev server of one app. Add `:local` (not for `dj`) to start it with the Firebase emulator.
- `npm run all:local` starts every app at once with the emulator, each in its own tab. `npm run all:local-sub` opens premium games.
- `npm run test -w apps/<app> -- <file>` runs the unit tests of one app, or one test file.
- `CHANGED_SINCE=origin/dev npm run check` runs the checks for the changed workspaces only. The `pre-push` hook does the same.

MCP servers:

- Rules servers, one per game: `basic-fantasy-rules`, `delta-green-rules`, `knave-rules`, `stonetop-rules`, `mork-borg-rules`, `mothership-rules`. Use the server of the app's own game for any rules question. Each server's content is in its own private repo on the gvorbeck GitHub account.
- Firebase plugin: project, SDK config and security rules questions, and Firebase documentation search. It reads the live project. Use it for questions. Use the `firebase` CLI for emulators.

## Rules

These rules override tool defaults, including defaults for commits, PRs and attribution.

- Make the smallest change that fully works. Reuse what is in `packages/` and the app's own `src/lib`, `src/rules` and `src/model` before writing new code. No abstractions, options, wrappers or "for later" code that nobody asked for.
- Name the change before the work starts: what it does, why, and the check that shows success. Repeat it in the first line of the PR text.
- At the start of a session, list the open issues with the label `planned`: `gh api 'repos/gvorbeck/dice-jar/issues?labels=planned&state=open'`. A milestone holds the due date. Name the issues that are due. Planned work goes in an issue with this label, not in this file.
- Before a task, check open PRs and recent merges for overlap. Before a large task, ask what the change must do and must not touch. A large task is a change in `packages/` or in more than one app.
- An adjacent bug is the next change. The report names it.
- A PR may change more than one app. Example: move shared code into `packages/` and switch every app to it. A workflow labels each PR with the name of every app it touches.
- Apps share one architecture. Align the apps whenever possible. Only visual style and game rules differ.
  - Use one mechanism per job: loading live data, saving, dice, errors, routing and state. Write each so the code reads as one hand's.
  - Before writing a mechanism, find how the other apps do it. If one app has it, use it.
  - If the apps differ from each other, say so. Then pick the best way and move every app to it.
  - A new app-local wrapper around a shared package is the same mechanism written twice. Example: a second dice helper beside `@dice-jar/dice`. Call the package directly.
- An app never imports from another app. Code that two apps use moves to `packages/`. The same PR switches every app with its own copy to the package and deletes the copy. Code that one app uses stays in that app.
- A change in `packages/` must pass the checks of every app that uses it.
- UI uses React Aria Components, the shared UI components and the CSS tokens.
  - No inline styles. One exception: the shared controls set `--value` and `--max`, and a stylesheet draws hearts or pips from them.
  - No new hex colors. No other UI or CSS library.
  - Add a token if one is missing.
  - New class names are BEM. A component that two apps need is headless and goes in `packages/`. See [docs/css-naming.md](docs/css-naming.md).
  - Styles and look tokens (colors, fonts, radii, shadows) are never shared.
  - Layout tokens are shared. `packages/browser/layout.css` sets them. Every game app imports it in `main.tsx` and inherits them. The Dice Jar landing page keeps its own layout.
  - An app may override a layout token in its own `:root`. The line carries a comment that says why. `scripts/layout.test.js` checks both rules.
- Ask before adding a dependency. The same dependency has the same version in every workspace.
- Delete code and docs that do not serve the goal, including code that the change leaves unused. `npm run knip` fails on unused files, exports and dependencies.
- Bug fix: fix the root cause in the shared code, not at each caller.
- Props: required when every caller has the value. Exact props, no spread. One exception: `{...field('x')}` in a view binds a control to a field of the record. It comes first. Stable keys.
- A prop holds a name, a value or one plain call. Name a block body, a handler with `preventDefault()` and then work, and a condition with two or more operators or with `&&` mixed with `||`. `cn()` never goes inside a prop: use `const cx = cn(...)` and `className={cx}`. Lint checks the block bodies and `cn()`.
- Game rules come from the book.
  - Before writing or changing rules logic or rules data, look it up with the rules MCP server of the app's game (`<game>-rules`). Each app's README names its server.
  - Cite the page in the test or comment.
  - Never use the server of another game.
  - If the server is not connected, read the content in its private repo: `gvorbeck/<game>-rules-mcp` (example: `gvorbeck/basic-fantasy-rules-mcp`). Use `gh api` to read it. Cite the page as usual.
  - If the repo is not reachable, stop. Report the server name and the error text.
- A known limit gets a comment: `// shortcut: <the limit>, <when to upgrade>`.
- Comments say why, in one line. No comments that repeat the code.
- A coverage floor only goes up. A new app starts at or above the floor in `apps/delta-green/vite.config.ts`.
- Never skip a hook (`--no-verify`), disable a lint rule inline, or lower a threshold to get a change through. Fix the cause or ask.
- Licensing: the root `LICENSE` is MIT. It covers everything except a directory with its own `LICENSE` or `NOTICE`. An app's game content follows the license of the game, not MIT. Never commit book text or other licensed material to the root or `packages/`. Ask the owner what an app's `NOTICE` must say.
- An agent commits, pushes its own branch and opens PRs without asking. Never push `dev` or `main`. Always ask before a merge.
- Make commits and PRs as gvorbeck: author and committer are the user. No commit, PR text or comment names an AI tool. This includes footers, trailers and session links.
- Cut a branch from `origin/dev` with `--no-track`: `git switch -c <name> --no-track origin/dev`. Without it, Git makes the new branch track `dev`, and a plain push lands its commits on `dev` with no PR. The `pre-push` hook refuses any branch other than `dev` pushing onto `dev`. After the branch exists, `git status -sb` must not show `...origin/dev`.
- Never create a git worktree. The owner does one change at a time in a local checkout and runs cloud sessions for parallel work. Do one change at a time on one branch in this checkout. If a second change is ready while the first is uncommitted, finish and report the first. Commit it before starting the second.

## Shared pages

A game app is a game file (`src/game.ts`), its views, a stylesheet and the rules of the game. `packages/app` makes the app from them. Corpseroll, Delta Green, Flatline, Glyph Quest and Hearthfire take all their pages from there. [docs/new-game.md](docs/new-game.md) is the guide. Read `apps/mork-borg/src` as the example of a long page, `apps/knave/src` for a creator with one step at a time, and `apps/mothership/src` for an app with two records.

- Record: a thing that the game saves, such as a character or a ship.
- Section: a titled part of a record. A creator step is a section too.
- Control: a shared component. The package owns its HTML.
- Rule: a function of the game. It reads a record and returns a `Result`. It never saves, shows or logs.

Four layers. A layer imports from itself and from the layers under it. `scripts/app-layers.test.js` holds the list and checks it.

1. Base: `dice`, `diff`, `game-id`, `clamp`, `firebase`, `supporter`, `discord-bot`, `budget`. No screen parts, because servers use it too.
2. Controls: `packages/browser`. It knows no game and no saving.
3. Pages: `packages/app`.
4. Games: `apps/<app>`.

`admin` and `e2e-helpers` are outside the layers: only scripts and tests use them.

- `packages/app` never imports from an app and never holds the name of a game.
- `packages/app/types.ts` imports types only.
- A view has no raw HTML. It uses shared controls, or a component in `src/custom/`. Lint checks it (`viewRules` in `eslint.config.js`).
- `packages/app/contract.txt` is the HTML that a stylesheet can count on. `npx vitest run -u` in `packages/app` writes it. Never edit it by hand.
- `game.ts` is in the first download of every page. It loads heavy files with `import()`.

A part that only one game has takes the first step of this list that works:

1. CSS. Hearts, skulls and cells are one `Counter` with different looks.
2. Shared controls that the game arranges. A ship is a second record.
3. A component in `src/custom/`, with its own markup.
4. A section of the Game page (`panels` in `game.ts`).

Three guards:

- No prop for one game. A shared control gets a new prop only when two games need it.
- No second copy. When a second game needs a component from `custom/`, it moves to `packages/app` in the same PR.
- One home for a fact. If one copy changes, the other does not, and something breaks, the two are one fact.
  - Keep it in one place and import it.
  - If a tool cannot import (`firestore.rules`), code writes the file, the file is committed, and a test fails when the two differ. Never edit such a file by hand.
  - If nothing breaks, the two only look alike. Leave both.

## Test-first loop

Every production change follows this loop.

- Write a test first. It fails for the expected reason. Read the failure message to check the reason.
- Write the smallest code that passes.
- Refactor only when the suite is green.
- One change per commit. Structure and behavior go in separate commits.
- Where the test goes:
  - Logic: `*.test.ts` next to the file.
  - `firestore.rules`: the app's `test/firestore.rules.test.ts`.
  - Anything a player clicks through: the app's `e2e/`.
- No test is possible for docs and config. Name the check before the work starts, for example `prettier --check` or a script from the README. Run it after.
- The loop does not replace "Completion checks". The tests of the loop feed `npm run check`, `test:rules` and `test:e2e`.

## Cloud sessions

- A cloud session works on the branch the session names. If the session names none, it cuts one from `origin/dev` with `--no-track`.
- A cloud session uses `gh api` (REST) for GitHub. GraphQL is refused.
- Setup before the checks:
  - The default `node` is v22, and `npm ci` refuses it. Put Node 24 first: `export PATH=/opt/node24/bin:$PATH`.
  - The default `java` is 21, and the emulators refuse it. Install Java 25: `apt-get install -y openjdk-25-jre-headless`. Run `apt-get update` first if the package is missing.
  - Run `npm ci` in each `apps/*/functions` directory too. Without it, knip in `npm run check` reports unused `firebase-admin` and `esbuild`.
  - If `test:e2e` fails with `Executable doesn't exist at /opt/pw-browsers/...`, the installed browser is a different build from the one Playwright wants. Link the names from the error to the installed build in a scratch directory, and set `PLAYWRIGHT_BROWSERS_PATH` to it. Example for build 1255 over 1243:

    ```bash
    P=/tmp/pw && mkdir -p $P
    for b in chromium chromium_headless_shell; do ln -sfn /opt/pw-browsers/$b-1243 $P/$b-1255; done
    ln -sfn /opt/pw-browsers/ffmpeg-1011 $P/ffmpeg-1011
    export PLAYWRIGHT_BROWSERS_PATH=$P
    ```

## Reports

- A check passes only when it ran in this session and exited 0. The report names the command.
- Run finished UI work in a real browser before calling it done. Playwright is in cloud sessions.
- A commit message and a PR text say what changed and why, in plain words. They follow the rules in "Style".
- To answer a review comment, say what changed and name the commit. Or say why nothing changed. Resolve a thread only after you push the fix.

## READMEs

- What the game apps have in common is in [docs/game-app.md](docs/game-app.md). The README of a game app has only the differences.
- Each app's README follows one layout and one voice. The rules are in [docs/readme-style.md](docs/readme-style.md).
- A change to an app's routes, scripts, secrets, data shape or deploy updates its README in the same PR. A change to a shared part updates the guide.

## Branches and releases

- `main` is production and deploys. Never work on it. Work happens on `dev`, or on a branch cut from `dev` for bigger changes. If the checkout is on `main`, switch branch before editing anything.
- To fix review comments on an open PR, work on the head branch of the PR (`gh pr view <n> --json headRefName`). Do not cut a new branch, so the fix lands in the PR. For a release PR, the branch is `dev`. Update it first (`git pull --ff-only`), because a local `dev` can lag.
- Changes reach `dev` by PR, or by a direct push by the user. Changes reach `main` only by a PR from `dev` merged with a merge commit, never squash. Nothing is live until the release PR merges.
- Adding or deleting a field takes two releases. One release allows it in `firestore.rules`. A later release uses it. Plan the change as two PRs through `dev` and `main`. In Corpseroll, Delta Green, Flatline, Glyph Quest and Hearthfire, the rules come from the schemas: a new field is `.optional()` in the schema in release 1, and release 2 uses it.
- When you finish, tell the user what is ready to commit and on which branch. The workflow of the user is in [README.md](README.md) under "Working on a change".

## Completion checks

- `/code-review` finds no issues. Run it before every push, and again after each fix. Never push before it finds nothing.
- `npm run check` passes at the root. It runs format, lint, unused code, the `scripts/` tests, then types and unit tests with coverage in every workspace.
- If the change touches an app's `firestore.rules`, `src/lib`, `src/pages` or Functions, or anything in `packages/`: `npm run test:rules` and `npm run test:e2e` pass for every affected app (`npm run test:rules -w apps/<app>`). Both need Java 25 on `PATH`.

## Common errors

- Firebase deploys the `functions/` directory of an app on its own. It keeps its own `package.json` and lockfile and is not an npm workspace.
  - It imports shared code by relative path, and esbuild bundles that code in.
  - It does not bundle `@dice-jar/*` packages (`--packages=external`). Nothing that the Functions import from the app may import them. The Functions build fails if its output mentions one.
  - See delta-green's `functions/package.json` and the Functions steps in its deploy workflow.
- Saves are diffs against what the tab last read. Shared code gets the path of a record from its definition in `game.ts` (`collection`), and `packages/app/store.ts` is the one place that builds it. Never write a whole document. It overwrites changes from another device.
- Firestore rules deploy before the build, and open tabs keep running the old build. For this reason a field change takes two releases (see "Branches and releases").
- E2E tests click the `label.choice` of a radio or checkbox. React Aria hides the input itself.

## New apps

The import steps and the list of readiness checks are in [docs/bringing-in-an-app.md](docs/bringing-in-an-app.md). A PR that brings in an app completes every item in it.
