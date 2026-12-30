# Corpseroll

Corpseroll is a character builder and party tracker for Mörk Borg. It runs at [corpseroll.dicejar.games](https://corpseroll.dicejar.games/). The app is `apps/mork-borg`, named for the game, the way knave is Glyph Quest.

It rolls a character the way the book does (Barebones p. 21): a class if you like, abilities and hit points, equipment, weapon and armor, and a name if you wish. After that you keep playing from the sheet. A game keeps everyone's characters and rolls in one place. There are no accounts.

Rules MCP server: `mork-borg-rules`. Every rule in `src/rules` cites its book and page.

## What's in it

- Classless characters (4d6 drop lowest on two abilities) and twelve optional classes: the six in the Barebones Edition, four from Feretory (Cursed Skinwalker, Pale One, Dead God's Prophet, Forlorn Philosopher) and two from Heretic (Sacrilegious Songbird, Shedding Vicar). Each class rolls its own silver, Omens, HP die, ability adjustments, weapon and armor dice, starting scrolls and its own table (starting items, specialties, gifts, shapes).
- Shared games. You get an ID like `karg-wemut-7f3k2a` and send the link to people. Anyone with the link can read and write the game. It's unlisted, not secret, so don't put anything in there you'd mind losing.
- A sheet for play: HP with broken (and the broken table) and dead, rest, infection, Omens and how to regain them, daily Powers, armor type and tier, silver, carrying capacity, class rules, getting better, notes.
- Tests, melee and ranged attacks and defence against a DR that already counts armor, burden and class, with crits and fumbles; free dice (`2d6+1`). Every roll goes to the game's log, which can't be edited.
- The home page remembers the last five games you opened in this browser.

Left out for now: the optional tables (terrible traits, broken bodies, bad habits, troubling tales), class origin tables and naming tables (Pale One, Dead God's Prophet), Herbmaster decoctions, the shop, Feats (Heretic), a GM screen, a Discord bot. The sheet shows a class's table result by name and points at the book for the rest.

## Routes

| Path                        |                                     |
| --------------------------- | ----------------------------------- |
| `/`                         | Open a game by ID or make a new one |
| `/g/:gameId`                | A game's party and roll log         |
| `/g/:gameId/c/:characterId` | One character, creation and sheet   |

Anything else redirects to `/`.

## Stack

React 19, TypeScript, Vite, React Router, React Aria Components, Zod, Firebase (Firestore, Hosting, optional App Check). Tests are Vitest and Playwright. Lint is ESLint with jsx-a11y.

## Running locally

Use Node 24 (see `.nvmrc`). Install once, at the repo root:

```bash
npm install
```

To try the app with no Firebase project, run it against the local emulator. It needs Java 25 and no `.env`, and the data is gone when you stop it. This is the only way to run it until the Firebase project exists:

```bash
npm run mb:local
```

To start the emulator with one game marked as premium, run the script below. It writes the game `supporter-demo` with `supporterUntil` (the date premium ends) one year ahead, then opens it:

```bash
npm run mb:local-sub
```

The game page's premium section shows only when `VITE_SUPPORTER` is set. `.env.production` and `.env.emulator` set it, so production builds and both emulator scripts show it. `npm run mb` hides it. The emulator scripts start no Functions emulator, so Turn on, Revoke and the password buttons fail locally. They start the Auth emulator, for the anonymous sign-in of a game password (`VITE_AUTH_EMULATOR`).

To use the real Firebase project, copy `.env.example` to `.env` and put the project's values in it:

```bash
cp apps/mork-borg/.env.example apps/mork-borg/.env
```

```bash
npm run mb
```

`VITE_APPCHECK_SITE_KEY` is optional. App Check makes Firestore refuse requests that don't come from the real site. Once it is enforced, the dev server needs a debug token: see [App Check](../../docs/firebase-project.md#6-app-check) in the Firebase project setup.

Other scripts (run with `-w apps/mork-borg`):

|                      |                                                                         |
| -------------------- | ----------------------------------------------------------------------- |
| `npm run build`      | Typecheck, then build to `dist/`                                        |
| `npm test`           | Run the tests once                                                      |
| `npm run check`      | Lint, typecheck, unused code (knip), unit tests with the coverage floor |
| `npm run test:rules` | `firestore.rules` against the emulator (needs Java 25)                  |
| `npm run test:e2e`   | Click-through tests and the accessibility scan (needs Java 25)          |

## Where things are

```
src/
  main.tsx  the fonts, the stylesheets and the start of the app. Every page, the header and the footer come from packages/app
  game.ts   the names and keys of the app, and its records: the path, the collection and the card of each
  character.tsx  the creator steps and the sheet sections of a character, made of the shared controls (loaded separately)
  custom/   the logo, the art of the home page, the credits of the footer, the newest rolls on the sheet
  rules/    the book's rules as functions (index.ts, and results.ts for what a button does), its tables (data/tables.ts) and the classes (data/classes.ts)
  model/    the Zod schema of a character
  theme.css the whole look: tokens, controls, pages and the printed sheet. The HTML it styles is in packages/app/contract.txt
firestore.rules
scripts/    local-sub.ts (seeds a premium game in the emulator)
functions/  the budget kill switch, the premium Functions (made in packages/supporter/server.ts) and the count of characters (packages/supporter/seats.ts)
```

The look is the Corpseroll design system: acid bile and pitch, blackletter titles over huge numerals, tilted cards. `src/theme.css` started from the files of the design system (minus its Google Fonts import: the fonts are self-hosted from `@fontsource`). A new version of the design system is not copied over it; its changes are made in the file by hand. The components are the shared controls of `packages/app`. Class names follow [docs/css-naming.md](../../docs/css-naming.md).

## Data

Firestore, no accounts. Knowing a game's ID gets you into it, unless the game has a password.

```
games/{gameId}                      { createdAt, schemaVersion }                      never changes from a browser
                                    supporterUntil (optional)                         Admin SDK only
                                    locked (optional)                                 Admin SDK only
games/{gameId}/members/{uid}        { at }                                            Admin SDK only
locks/{gameId}                      { salt, hash, failures, failedSince }             Admin SDK only
unlocks/{polarKeyId}                { gameId }                                        Admin SDK only
seats/{gameId}                      { held, ids }                                     Admin SDK only
games/{gameId}/characters/{id}      { name, className, hp, hpMax,                     create, update, delete
                                      character, createdAt, updatedAt }
games/{gameId}/rolls/{id}           { characterId, characterName, label, detail,      create only
                                      total, createdAt }
```

A game can carry a password (`locked`). The rules then let a browser into the game and its subcollections only while the browser's anonymous sign-in (Firebase Auth, no account) has a `members/{uid}` document. A missing game still reads as missing. Only the Admin SDK writes `locked`, `members` and `locks/{gameId}` (the password's salt and hash), and no browser reads `members` or `locks`. In a premium game, the game page shows the shared `GameLockSection` (`packages/app/Premium.tsx`) above the premium section: it sets, changes or removes the password through the `gameLock` Function, which signs the browser in anonymously first and makes it the only member. A read that the rules refuse shows the shared `LockedGame` in place of the page: the password goes to `gameUnlock`, which adds the browser to `members`, and "Forgot the password?" sends the supporter code (or the owner code) that holds the game's premium and a new password to `gameLockReset`. Ten wrong passwords in 15 minutes stop the tries on that game until the 15 minutes end. When premium ends, `supporterRefresh` and `supporterRevoke` remove `locked`, `members` and the lock, so the game opens again. `LockedGame` calls `supporterRefresh` once, so a locked game opens as soon as someone visits after premium ended. The app styles both components in `theme.css`. `packages/app/firebase.ts` starts Firebase Auth at load (`startAuth` in `packages/app/auth.ts`), so a member's reads carry its sign-in.

The first four fields of a character are a copy of what the game page lists, so listing never parses a sheet. `character` is the sheet itself (`src/model/character.ts`). The rules don't let anyone list games or delete a game or a roll. Anyone with the link can delete a character, and that can't be undone. A character left within the app before anything was rolled, named or written is deleted, so the party doesn't fill with empty cards. The delete checks the stored sheet is still blank, so one that another tab has filled in since is kept. Every write is checked against an allowed set of keys, string lengths and number ranges.

Premium comes from a Polar subscription, the same as in Glyph Quest: the `supporterActivate`, `supporterRevoke` and `supporterRefresh` Functions, the owner code, and the one-day lease on `supporterUntil` work as its README says (`apps/knave/README.md`, "Data"). Premium features show only in builds with `VITE_SUPPORTER`, and only while the game's `supporterUntil` is in the future. The game page shows the shared `SupporterSection` (`packages/app/Premium.tsx`) last, styled in `theme.css`. It is open while premium is off, and closed under "Premium: Active" once premium is on. A thorned crown after the game's name marks a premium game. While premium is on, the game page also shows the shared `GameBackup`: a backup file of every character and the roll log (`exportGame` in `@dice-jar/firebase`), and a way to add characters back from one. A character the game already has, by its ID, is not added again. A backup of another game adds its characters with new IDs. The character page also shows a "Print / PDF" button that opens the browser's print dialog; the print rules in `theme.css` give the printed sheet light paper and hide the page around it and the roller. The browser's own Print menu still works without premium. The roll log shows the newest 50 rolls. In a premium game, a "Show older rolls" button under it reads 50 more each time (`olderRolls` in `@dice-jar/firebase`, joined to the live list by `useOlderPages` in `packages/app`). Only the browser holds a free game to 50: the rules let anyone read every roll. A free game holds 5 characters (`FREE_CHARACTERS` in `packages/app/Premium.tsx`): at 5 or more, "New character" is off and a note says why. A game that already has more keeps them. Premium lifts the limit. The browser alone checks it (issue #297).

A free game holds 5 characters, and the rules enforce it. It works as the README of Glyph Quest says (`apps/knave/README.md`, "Data").

`firestore.rules` is written from the schemas in `src/model/`, so do not edit it. After a change of a schema, run `npx vitest run src/firestore.rules.test.ts -u` and read the diff of the rules. A new field is `.optional()` in the schema for one release, and the next release uses it. A sheet holds at most 30 keys. When a character saves, it only sends the fields that changed since that tab last read or wrote them.

## Deploying

Pushing to `main` runs [deploy-mork-borg.yml](../../.github/workflows/deploy-mork-borg.yml) when `apps/mork-borg/` or a shared file changed, and you can also run it by hand from the Actions tab. It calls the shared [deploy-firebase.yml](../../.github/workflows/deploy-firebase.yml): build, deploy Firestore rules, deploy Functions (only when `functions/` or a shared file it bundles changed), deploy Hosting to the `corpseroll-4a4e4` project.

Rules go out before the new build, and tabs that are already open keep running the old build for a while. So the rules have to accept writes from both builds at once. Adding a field takes two releases (allow it, then use it), and removing one also takes two (stop writing it, then stop allowing it). After a deploy, an old tab may ask for a file that no longer exists. The app reloads once. If it fails again within a few seconds, it shows the error instead of reloading forever.

The workflow needs these repository secrets: `MORK_BORG_FIREBASE_API_KEY`, `MORK_BORG_FIREBASE_AUTH_DOMAIN`, `MORK_BORG_FIREBASE_PROJECT_ID`, `MORK_BORG_FIREBASE_STORAGE_BUCKET`, `MORK_BORG_FIREBASE_MESSAGING_SENDER_ID`, `MORK_BORG_FIREBASE_APP_ID`, `MORK_BORG_APPCHECK_SITE_KEY` and `FIREBASE_SERVICE_ACCOUNT_CORPSEROLL_4A4E4`. The premium Functions also need the Firebase secrets `POLAR_TOKEN` and `OWNER_CODE` (docs/firebase-project.md, step 6b). They must be stored before the first deploy with the premium Functions, or the Functions deploy fails. The service account's roles, and the other one-time setup of the project, are in [docs/firebase-project.md](../../docs/firebase-project.md).

| Function                         | Region      | Does                                                            |
| -------------------------------- | ----------- | --------------------------------------------------------------- |
| `budgetKillSwitch`               | us-east1    | Turns billing off at the $5 budget                              |
| `supporterActivate`              | us-east1    | Turns premium on for a game with a Polar code                   |
| `supporterRevoke`                | us-east1    | Turns premium off for a game and frees the code                 |
| `supporterRefresh`               | us-east1    | Renews a game's premium while the subscription is active        |
| `gameLock`                       | us-east1    | Sets, changes or removes a premium game's password              |
| `gameUnlock`                     | us-east1    | Lets a browser into a locked game with its password             |
| `gameLockReset`                  | us-east1    | Sets a new password with the code that holds the game's premium |
| `characterMade`, `characterGone` | us-central1 | Count the characters of a game                                  |

If the site is shut off for going over budget, follow [docs/budget-shutoff.md](../../docs/budget-shutoff.md).

## Legal

Corpseroll is an independent production by J. Garrett Vorbeck and is not affiliated with Ockult Örtmästare Games or Stockholm Kartell. It is published under the MÖRK BORG Third Party License. MÖRK BORG is copyright Ockult Örtmästare Games and Stockholm Kartell. See [NOTICE](NOTICE).
