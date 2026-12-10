# Dependencies

Where each dependency belongs, and why. Checked against `dev` at commit `41f5106`.

## How installs work

- One lockfile at the root covers every app and package. npm puts one copy of each dependency in the root `node_modules`.
- No app installs alone. CI and every deploy run `npm ci` at the root, then `npm run build -w apps/<app>`.
- Only an app's `functions/` folder installs alone (`npm ci --prefix`). Firebase deploys it alone, so it keeps its own `package.json` and lockfile.
- An app is private and Vite bundles it. `dependencies` or `devDependencies` does not change the build. Both install in CI.

## Rules

- Root `devDependencies`: a tool that two or more workspaces run. One copy, one version, one place to bump.
- App `dependencies`: a library that the app's browser bundle imports, and a font the app loads.
- App `devDependencies`: `@dice-jar/*` workspace packages, and anything only that app's scripts or tests use.
- Package `peerDependencies`: a library the package imports and the app must supply. A `devDependencies` copy stays for the package's own tests.
- Same dependency, same range in every workspace. A comment or an entry below says why when it differs.

## Root `devDependencies`

Test: the entries were moved to the root in a scratch copy, then reverted. `npm run knip` was clean. Typecheck passed for dice-jar and knave. Build passed for dice-jar and knave. Unit tests passed for bfrpg, stonetop, `packages/browser` and `packages/stale-build`. The lockfile lost about 300 lines, because six nested copies of `@vitejs/plugin-react` became one. `test:rules` and `test:e2e` did not run (no Java, no browser here). Run both in the follow-up PR.

| Dependency                                       | Now in                                                | Reason                                                                                                                               |
| ------------------------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `vite`, `@vitejs/plugin-react`                   | every app                                             | Every app builds and tests the same way.                                                                                             |
| `@types/react`, `@types/react-dom`               | every app, `packages/browser`                         | Type tools, one version for all.                                                                                                     |
| `@playwright/test`                               | every app, `packages/e2e-helpers`                     | Two copies of Playwright in one tree break a test run. One copy removes the risk.                                                    |
| `jsdom`                                          | five apps, `packages/browser`, `packages/stale-build` | Test environment for vitest.                                                                                                         |
| `@testing-library/*`                             | bfrpg, stonetop, `packages/browser`                   | Three workspaces use them. The next app that tests UI needs them too.                                                                |
| `@types/node`                                    | bfrpg                                                 | Every `tsconfig.node.json` and two packages ask for `types: ["node"]`. Five of them work today only because bfrpg's copy is hoisted. |
| `firebase-tools`, `@firebase/rules-unit-testing` | five Firebase apps                                    | The emulator scripts call the CLI. Every rules test uses the same library.                                                           |

## App `dependencies`

- `react`, `react-dom`, `react-aria-components`, `react-router-dom`, `firebase`, `zod`: the bundle imports them, so the app declares them. With them in the root, `npm run knip` stays clean (tested), but it no longer reports an app that does not use one. The manifest then stops saying what the app ships. Every app has the same range today, and npm installs one copy.
- `@fontsource/*`: each app has its own look. Every range is `^5.3.0`. A font two apps share stays in both.
- `@tiptap/*`: only stonetop uses it.
- `firebase-admin` in bfrpg and stonetop: their scripts import it directly.
- `@dice-jar/*`: always `devDependencies` in an app. See "Wrong place" for bfrpg.

## Wrong place

| Entry                                            | Problem                                                                                                                    | Change                                                                     |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `@dice-jar/firebase` in bfrpg `dependencies`     | Every other app lists it in `devDependencies`.                                                                             | Move to `devDependencies`.                                                 |
| `firebase` in `packages/firebase`                | The package imports `firebase/*` and needs the app to supply it. It is a `devDependency` only.                             | Add `peerDependencies`, keep the `devDependencies` copy.                   |
| `react-aria-components` in `packages/browser`    | It is a `dependency`. A different range in an app could install a second copy.                                             | Move to `peerDependencies`, keep a `devDependencies` copy, as for `react`. |
| `firebase-admin` in delta-green `e2e/helpers.ts` | The helper loads it from `functions/` with a custom `require`. The other apps import it from the app or `@dice-jar/admin`. | Follow-up: pick one mechanism for all apps. Run it as its own change.      |

bfrpg has no `@dice-jar/game-id`. This is correct: bfrpg does not import it.

## Unused entries

- `npm run knip` is clean at the root and in every workspace at `41f5106`, once every `functions/` folder is installed.
- Without `npm ci --prefix apps/<app>/functions`, knip reports `esbuild` and `firebase-admin` in `functions/` as unused. Install them first.
- `firebase-admin` in four `functions/` folders looks unused to knip because no source imports it. Keep it. `firebase-functions` has it as a peer dependency.

## `functions/` folders

- Keep one lockfile per folder. Firebase deploys each alone.
- `@google-cloud/billing`, `firebase-functions`, `firebase-admin` and `esbuild` repeat in all five folders. Nothing shares them. Dependabot opens one PR for each folder, and `minor-and-patch` groups them.
- Version gap: `firebase-admin` is `^14.5.0` in apps and `^14.5.1` in `functions/`. Align the apps to `^14.5.1`.
- Version gap: `typescript` is `^7.0.2` in `functions/` and `^5.9.3` at the root. The root stays on 5 because `typescript-eslint` does not allow 7 yet (see `.github/dependabot.yml`). Move the root to 7 when it does.

## Other tools

- npm `overrides` only force a version of a package already in the tree. They do not declare a dependency. They do not help here.
- npm catalogs (one shared version list) were not found in npm 10.9.9 (`npm help package-json` has no entry). CI uses the npm that ships with Node 24. That version was not checked.
- Dependabot needs no change. The `/` entry covers the root lockfile and every workspace. Each `functions/` folder keeps its own entry.

## Follow-up PRs

1. Move the root `devDependencies` from the table above. One PR, because every app and two packages change together. Run `check`, `test:rules` and `test:e2e` for every app.
2. Fix the wrong-place entries. Packages first, then bfrpg.
3. Align `firebase-admin` to `^14.5.1` in the apps.
4. Add a `scripts/` test that fails when the same dependency has two ranges across workspaces and `functions/` folders. List the known exceptions in the test.
5. Pick one way for an app's e2e helper to load `firebase-admin`.
