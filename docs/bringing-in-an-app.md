# Import checklist

For an app that is not made yet, start with [new-game.md](new-game.md). The list of readiness checks below is for both.

Copy the app to `apps/<app>/` as it is, without `.git`, `node_modules`, `dist` or `.env`. Then follow these steps in order. They were rehearsed with delta-green, and every check passed afterwards.

1. Delete the app's own `eslint.config.js`, `knip.jsonc`, `AGENTS.md`, `CLAUDE.md`, `.github/` and `package-lock.json`. The root versions replace them. Move its deploy workflow into the root `.github/workflows/` by hand. Do not copy it.
2. Run `npx prettier --write apps/<app>` once. It goes in the same commit as the copy, because the hooks refuse unformatted files.
3. Remove `@eslint/js`, `eslint-plugin-jsx-a11y`, `eslint-plugin-react-hooks`, `globals` and `typescript-eslint` from the `package.json` of the app. They live in the root, and knip fails on them otherwise. Then run `npm install` at the root.
4. Add the app, and its `functions/` if it has one, to `knip.jsonc`. The `functions/` entry must include `src/**/*.test.ts`. Without it, knip reports the tests and the exports they use as unused.
5. Install the Functions dependencies: `npm ci --prefix apps/<app>/functions`.

An app is ready when all of these are true:

- Its `check`, `test:rules` and `test:e2e` pass.
- It has an entry in `scripts/hosting-headers.js`, and `node scripts/hosting-headers.js` has written the headers into its `firebase.json`. `scripts/hosting-headers.test.js` fails without it.
- It has a workspace entry in `knip.jsonc`, and one for its `functions/` if it has one.
- It has a coverage floor, at or above the floor of delta-green.
- Its Dependabot entries exist, including its `functions/` directory if it has one.
- Its Firebase project has every step in [firebase-project.md](firebase-project.md) done, and its column in the table at the end of that file is filled in. The deploy cannot do those steps itself. A missing step fails the first deploy after the rules are already live.
- Nothing in it imports from another app.
- Its README follows [readme-style.md](readme-style.md).
- It has an `apps/<app>/LICENSE` or `NOTICE` that states the terms of its game content. The `license` field in its `package.json` matches (`SEE LICENSE IN LICENSE` if the terms are custom).
- The privacy page (`apps/dice-jar/src/Privacy.tsx`) and the terms page (`apps/dice-jar/src/Terms.tsx`) name the app, and say what it stores.
- The Polar product description is up to date. The owner edits it by hand: Polar dashboard → Catalog → Products → Dice Jar Supporter → Checkout Page → Description. If the license of the app's game requires a disclaimer where a product is sold, the description carries that sentence word for word. An app that joins premium later does the same in the change that turns premium on, and updates the premium lines of the terms page.
- Every page's footer is `<DiceJarFooter>` from `@dice-jar/browser`. It shows "Another app pulled from the Dice Jar", then the legal text of the app as its children. An app that starts with `startApp` gets it from `packages/app/Frame.tsx`, and gives the text as `legal` in `game.ts`. `scripts/apps.test.js` fails without it. The dice-jar landing page is the exception.
- Every page has a `lang` attribute, a unique `<title>` and a description. Pages of link-only games (`/g/...`) are `noindex`, because a game is unlisted, not secret.
- Its e2e tests run the automated accessibility check (axe) on every page. The first app in adds `@axe-core/playwright` (ask the owner first). The helper moves to `packages/` when a second app needs it.
- An audit with the MCP server of the game's ruleset confirms that the rules of the game are implemented correctly.
