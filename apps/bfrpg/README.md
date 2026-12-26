# Codex.Quest

Codex.Quest is a character creator and game manager for Basic Fantasy Role-Playing Game (BFRPG). It runs at [codex.quest](https://codex.quest/). The app is `apps/bfrpg`. You sign in with an email and password or with Google, and your characters and games are saved to your account. A character sheet can be shared by its link.

Rules MCP server: `basic-fantasy-rules`.

## What's in it

- A step-by-step character creation wizard.
- Races and classes from the Core Rules and the supplements, plus custom races and classes.
- Character sheets you can edit while you play. The equipment shop on the sheet has two modes: Buy takes the cost from coins of any kind, and Loot adds items for free.
- Dice rolling.
- Games for a Game Master, with the players' characters, encounters and initiative tracking, and encounter and treasure generators.
- Saves that sync across your devices. A save sends only the fields that changed.
- An automated accessibility check (axe) of every page in the e2e tests, and keyboard and screen reader support.

## Routes

| Path                        |                                   |
| --------------------------- | --------------------------------- |
| `/`                         | Your characters and games         |
| `/new-character`            | The character creation wizard     |
| `/new-game`                 | Make a game                       |
| `/u/:userId/c/:characterId` | One character's sheet             |
| `/u/:userId/g/:gameId`      | One game's sheet (only its owner) |

Anything else shows a not-found page.

## Stack

React 19, TypeScript, Vite, React Router, plain CSS with tokens (`src/styles/tokens.css`), Firebase (Auth, Firestore, Hosting, Functions, optional App Check). Tests are Vitest and Playwright. Shared code from `packages/` does the live Firestore data (`useSub`), diff saves, local storage, toasts, dice and class names. Style and component patterns are in [src/components/STYLE_GUIDE.md](src/components/STYLE_GUIDE.md).

## Running locally

Use Node 24 (see `.nvmrc`). Install once, at the repo root:

```bash
npm install
```

To try the app with no Firebase project, run it against the local Auth and Firestore emulators. It needs Java 25 and no `.env`, and the data is gone when you stop it. The `demo-` project ID and dummy keys in `.env.emulator` mean nothing can reach the real Firebase project:

```bash
npm run bf:local
```

Open the app and use **Sign Up**.

To use the real Firebase project, copy `.env.example` to `.env` and put the project's values in it:

```bash
cp apps/bfrpg/.env.example apps/bfrpg/.env
```

```bash
npm run bf
```

`VITE_APPCHECK_SITE_KEY` is optional. App Check makes Firestore refuse requests that don't come from the real site. Once it is enforced, the dev server needs a debug token: see [App Check](../../docs/firebase-project.md#6-app-check) in the Firebase project setup.

Other scripts (run with `-w apps/bfrpg`):

|                                                                   |                                                                         |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `npm run build`                                                   | Typecheck, then build to `dist/`                                        |
| `npm run preview`                                                 | Serve the build                                                         |
| `npm test`                                                        | Run the tests once                                                      |
| `npm run test:coverage`                                           | Run the tests with a coverage report                                    |
| `npm run check`                                                   | Lint, typecheck, unused code (knip), unit tests with the coverage floor |
| `npm run test:rules`                                              | `firestore.rules` against the emulator (needs Java 25)                  |
| `npm run test:e2e`                                                | Click-through tests, axe scan on desktop and phone (needs Java 25)      |
| `npm run backup`, `audit-backup`, `migrate`, `rehearse-migration` | The data migration. See [MIGRATION.md](MIGRATION.md)                    |

## Where things are

```
src/
  components/  app (routes), pages, features (character, game), domain (dice, equipment, spells), modals, ui
  data/        classes, races, equipment, magic, monsters and sample data
  constants/   game rules and layout constants
  hooks/       React hooks (auth, character, queries, mutations, dice, forms, accessibility)
  services/    Firestore, auth, saving, loading data, schemas and the migration
  lib/         Firebase setup and local state
  utils/       rules math and helpers (combat, equipment, currency, content)
  validation/  checks for character data
  types/       TypeScript types
  styles/      tokens.css and global styles
e2e/           click-through and accessibility tests
firestore.rules
functions/     the budget kill switch
scripts/       backup, audit and migration scripts
```

## Data

Firestore, with accounts. Everything lives under its owner:

```
users/{userId}/characters/{id}    a character
users/{userId}/games/{id}         a game
```

Anyone who has a character's path can read that one character, so a sheet can be shared by link. Only the owner can list or write characters. A game is private to its owner. Players' characters are what a Game Master reads, never other users' games.

Every stored character and game carries `schemaVersion`, `createdAt` and `updatedAt`. `src/services/documentSchemas.ts` describes the stored shape with Zod. The scripts that migrate old documents are described in [MIGRATION.md](MIGRATION.md).

shortcut: the rules don't check the shape of a write, so the owner can store any fields (`firestore.rules` says so at the top). Add `hasOnly` key lists and size bounds like the other apps once the stored shape is fixed. Until then, adding a field needs no rules release.

## Deploying

Pushing to `main` runs [deploy-bfrpg.yml](../../.github/workflows/deploy-bfrpg.yml), which calls the shared [deploy-firebase.yml](../../.github/workflows/deploy-firebase.yml): build, deploy Firestore rules, deploy Functions (only when `functions/` or a shared file it bundles changed), deploy Hosting to the `codex-quest` project.

Rules go out before the new build, and tabs that are already open keep running the old build for a while. So adding or removing a field the rules care about takes two releases. After a deploy, an old tab may ask for a file that no longer exists. The app reloads once. If it fails again within a few seconds, it shows the error instead of reloading forever.

The workflow needs these repository secrets: `BFRPG_FIREBASE_API_KEY`, `BFRPG_FIREBASE_AUTH_DOMAIN`, `BFRPG_FIREBASE_PROJECT_ID`, `BFRPG_FIREBASE_STORAGE_BUCKET`, `BFRPG_FIREBASE_MESSAGING_SENDER_ID`, `BFRPG_FIREBASE_APP_ID`, `BFRPG_APPCHECK_SITE_KEY` and `FIREBASE_SERVICE_ACCOUNT_CODEX_QUEST`. The service account's roles are in [docs/firebase-project.md](../../docs/firebase-project.md).

| Function           | Region   | Does                               |
| ------------------ | -------- | ---------------------------------- |
| `budgetKillSwitch` | us-east1 | Turns billing off at the $5 budget |

If the site is shut off for going over budget, follow [docs/budget-shutoff.md](../../docs/budget-shutoff.md).

## Legal

The contents of this directory are licensed under the [Creative Commons Attribution-ShareAlike 4.0 International License](http://creativecommons.org/licenses/by-sa/4.0/). See [LICENSE](LICENSE).

The game content is adapted from the [Basic Fantasy Role-Playing Game](https://basicfantasy.org), 4th Edition, Release 142, Copyright © 2006-2025 Chris Gonnerman and contributors. The book's text is under CC BY-SA 4.0. Its artwork belongs to the artists and is not under that license. The book's copyright page lists the contributors. The footer of every page shows this credit.

Codex.Quest is not affiliated with or endorsed by the Basic Fantasy Role-Playing Game Project.
