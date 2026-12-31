# dice-jar

Tabletop RPG character apps, one per game, sharing their tooling and their code. Package scope: `@dice-jar/*`.

delta-green, stonetop, bfrpg, knave, mork-borg and mothership are in so far (stonetop is the app behind hearthfire.camp, bfrpg the one behind codex.quest, knave the one behind glyph.quest, called Glyph Quest, mork-borg the one called Corpseroll, and mothership the one called Flatline). `apps/dice-jar` is the landing page at dicejar.games, listing the apps. Five of the games (all but bfrpg) are built from the same pages: [docs/game-app.md](docs/game-app.md) says what they have in common, and [docs/new-game.md](docs/new-game.md) how to make another. The first plan of the repo, now history, is in [docs/brief.md](docs/brief.md). The rules for changing anything, including how an app's README is written, are in [AGENTS.md](AGENTS.md). Setting up an app's Firebase project is in [docs/firebase-project.md](docs/firebase-project.md), and what to do when a site is shut off for going over budget is in [docs/budget-shutoff.md](docs/budget-shutoff.md).

| App         | Game              | Rules MCP server      | Access    |
| ----------- | ----------------- | --------------------- | --------- |
| delta-green | Delta Green       | `delta-green-rules`   | link-only |
| stonetop    | Stonetop          | `stonetop-rules`      | link-only |
| dice-jar    | none (landing)    | none                  | public    |
| bfrpg       | Basic Fantasy RPG | `basic-fantasy-rules` | accounts  |
| knave       | Knave             | `knave-rules`         | link-only |
| mork-borg   | Mörk Borg         | `mork-borg-rules`     | link-only |
| mothership  | Mothership        | `mothership-rules`    | link-only |

Rules servers are named `<game>-rules`; bfrpg's is `basic-fantasy-rules`, named for the game as its books call it. `delta-green-rules`, `stonetop-rules`, `basic-fantasy-rules`, `knave-rules`, `mork-borg-rules` and `mothership-rules` are connected.

## Licensing

The code here is MIT ([LICENSE](LICENSE)): the tooling, everything in `packages/`, and app code. Use it, fork it, learn from it.

Game content is different. The rules text, game data, art, names and trademarks in an app belong to the game's publisher, and an app may need its own terms to match the license its game is published under. So:

| What                                                 | Terms                                                                 | Where it's stated                |
| ---------------------------------------------------- | --------------------------------------------------------------------- | -------------------------------- |
| Tooling, `packages/`, app code                       | MIT                                                                   | the root `LICENSE`               |
| An app's game content (rules text, data, art, names) | the game's own license or the publisher's permission                  | `apps/<app>/LICENSE` or `NOTICE` |
| Book text                                            | only in an app whose terms allow it; never in the root or `packages/` | `apps/<app>/LICENSE` or `NOTICE` |

Where an app has its own `LICENSE` or `NOTICE`, that file governs the app's directory. delta-green's Legal section in its README is the model: published by arrangement with the publisher, with the code's own copyright kept apart from the game's.

## Layout

```
apps/<app>/          one app each: its own firebase.json, .firebaserc, firestore.rules, functions/, e2e/, test/
packages/<name>/     shared code, created only when a second app needs it
scripts/             workspaces.js: runs a script in every workspace that has it; hosting-headers.js: the security headers of every app's firebase.json
docs/                the guide to the game apps, the steps for a new game, Firebase project setup, budget shut-off steps, class names
drafts/              every page of every game without Firebase (`npm run drafts`)
.github/             checks workflow, dependabot.yml, rulesets, CODEOWNERS, PR template
.husky/              git hooks
```

## Running locally

Use Node 24 (`.nvmrc`; `engine-strict` refuses anything else), on macOS, Linux or WSL. The hooks and `scripts/` assume `sh` and `npm` on the PATH, so native Windows isn't supported.

```bash
npm ci
```

```bash
npm run check
```

`npm ci` also installs the git hooks. One app's script: `npm run dev -w apps/<app>`. To start an app's dev server: `npm run dj` (the landing page), `npm run dg` (delta-green), `npm run st` (stonetop), `npm run bf` (bfrpg), `npm run kn` (knave), `npm run mb` (mork-borg) or `npm run ms` (mothership).

Add `:local` to any of those but `dj` (`npm run mb:local`) to run the app against a local Firestore emulator (and Auth for bfrpg) instead of its real Firebase project: no `.env` needed, nothing reaches production, and the data is gone when you stop it. It needs Java 25, and only one app at a time can run this way, since they share port 8080. To run every app at once, use the two scripts under this paragraph. The emulator UI is at http://127.0.0.1:4000. The fake config is the app's `.env.emulator`, the same one its browser tests use.

`npm run all:local` starts every app on one emulator and opens each in its own tab. `npm run all:local-sub` does the same, and opens a premium game (`supporter-demo`) in each app that sells premium. Each app has its own port, from 5173 up, so a game list stays with its app. One Ctrl+C stops everything.

| Root script                                                                     |                                                                                                                                                    |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`                                                                 | `prettier --check .`, `eslint .` (warnings fail it too), `knip`, the tests for `scripts/`, then `typecheck` and `test:coverage` in every workspace |
| `npm run format`                                                                | Prettier, writing                                                                                                                                  |
| `npm run lint` / `knip`                                                         | ESLint / unused files, exports and dependencies, whole repo                                                                                        |
| `npm run build`, `test`, `typecheck`, `test:coverage`, `test:rules`, `test:e2e` | That script in every workspace that has it. `test:rules` and `test:e2e` need Java 25                                                               |

Every workspace uses the same script names: `dev`, `build`, `test`, `lint`, `typecheck`, `knip`, `test:coverage`, `test:rules`, `test:e2e`, `check`.

## Working on a change

`main` is production and deploys. `dev` is where work lands first and never deploys. Nothing reaches `main` except through a PR from `dev`.

1. **Start from `dev`.** `git switch dev && git pull`. For anything bigger than a small fix, cut a branch: `git switch -c <name>` from `dev`. Starting from `origin/dev` instead? Add `--no-track`, or the branch will push straight to `dev`.
2. **Work.** Run `npm run check` as you go, plus `npm run test:rules` and `npm run test:e2e` when [AGENTS.md](AGENTS.md) says to.
3. **Commit and push the branch.** The hooks check formatting and lint on commit, and run `npm run check` on push, limited to the workspaces changed since `origin/dev` and the apps that use them (all of them when a file outside `apps/` and `packages/` changed). They can't be skipped, and they refuse `main`.
4. **PR into `dev`.** It's the default base. The `checks` job runs; merge when it's green. Dependabot's PRs go through the same step. Nothing is live yet.
5. **Release.** Open a PR with base `main` and compare `dev`. Merge it with **Create a merge commit**, not squash, or `main` and `dev` drift apart and the next release shows the same changes again. The merge deploys: rules first, then Functions, then Hosting.

Adding or removing a Firestore field takes two releases, because open tabs keep running the old build. Release 1 allows the field in `firestore.rules`; release 2 starts using it. For example, adding avatars to a character sheet: one PR that allows `avatarUrl` in the rules, released; then a later PR where the app writes it.

## Hooks

- `pre-commit`: Prettier (`--check`) and ESLint on staged files. A commit with unformatted or lint-failing code is refused; run `npm run format` and commit again.
- `pre-push`: `npm run check` for the workspaces changed since `origin/dev` (`CHANGED_SINCE`, see `scripts/workspaces.js`), after refusing a push of any branch other than `dev` onto `dev` (a branch cut from `origin/dev` tracks `dev` unless you pass `--no-track`).
- Once `main` is on GitHub, both hooks also refuse a commit on `main` and a push to it. Work on `dev` (or another branch) and open a PR into `main`. The first push of `main` is allowed. Branch protection on GitHub enforces the same rule for everyone.

## CI

[`.github/workflows/checks.yml`](.github/workflows/checks.yml) runs on every PR to `dev` or `main` and every push to `dev` and `main`. A `repo` job runs format, lint, knip, the `scripts/` tests and the packages' types and tests. One job per app, side by side, runs that app's `typecheck`, `test:coverage`, `build`, `test:rules` and `test:e2e`. A PR gets jobs only for the apps it changes and the apps that use a package it changes (every app if it changes a file outside `apps/` and `packages/`, such as the lockfile or a workflow); a push checks every app. On a PR, a `pictures` job per app takes a picture of each page, before and after the change, and compares the two. It is red when a page looks different, and its artifact holds the pictures. `checks` does not wait for it, so a new look that is wanted can merge. No picture is in the repo. The rulesets require the final `checks` job, which passes only if the others did. Work goes to `dev`; `main` deploys. Each app brings its own deploy workflow. Before an app's first deploy, its Firebase project needs the one-time owner steps in [docs/firebase-project.md](docs/firebase-project.md).

[`label-pr.yml`](.github/workflows/label-pr.yml) labels each PR with the name of every app it touches, so PRs can be filtered by app.

Dependabot targets `dev`: npm weekly (minor and patch grouped, each major alone), GitHub Actions monthly. Greptile reviews release PRs into `main` against [AGENTS.md](AGENTS.md) (`greptile.json`); PRs into `dev` get no review, to save its monthly credits.

## Branch protection

The rules are in [.github/rulesets/](.github/rulesets/), and the GitHub settings section below says how to import them. Both branches require `checks` and block force pushes and deletions. The differences, and why:

- `dev` has no pull request rule, and admins may bypass it, so you can push work there. A required check blocks direct pushes, because a new commit hasn't passed it yet, so the bypass is what allows them. Dependabot's PRs to `dev` still need `checks`.
- `main` takes changes only through a PR from `dev`, merged with a merge commit, and nobody can bypass it. `checks` runs on that PR too.
- Neither requires being up to date, so Dependabot's weekly PRs don't each need an update and a new CI run after another one merges. On `main` it would also block every next release, because each merge adds a commit `dev` lacks, until `main` is merged back.

## GitHub settings

The repo is public. In Settings:

- **General → Pull Requests:** turn on "Automatically delete head branches".
- **Advanced Security:** turn on Dependabot alerts, Dependabot security updates, secret scanning with push protection, and CodeQL (default setup, JavaScript/TypeScript: scans pushes and PRs on `dev` and `main`, and weekly).
- **Rules → Rulesets:** one ruleset per branch, as in "Branch protection" above. Both are saved in [.github/rulesets/](.github/rulesets/) and can be imported (New ruleset → Import a ruleset). If you change a ruleset in GitHub, update its file. On `main`, set the pull request rule's allowed merge methods to **merge commit only**, so a release can't be squashed by mistake.
- **Pages:** set Source to "GitHub Actions" and the custom domain to `dicejar.games`, then turn on Enforce HTTPS. In Environments → `github-pages`, allow deployments from `main` (by default only the default branch, `dev`, may deploy). DNS for dicejar.games: the four GitHub Pages `A` records (and `AAAA` for IPv6) on the apex, as GitHub's custom-domain docs list them.
- **Private vulnerability reporting:** turn it on in Advanced Security. [SECURITY.md](SECURITY.md) sends reporters there.
- **Actions → General → Fork pull request workflows:** require approval for all external contributors (already set).
- **Greptile:** install the GitHub app on this repo only, at greptile.com. `greptile.json` is its config, and it reads [AGENTS.md](AGENTS.md).
