# Flatline

Flatline is a character creator and crew tracker for Mothership 1st Edition, styled as a ship's terminal with a heart monitor. It runs at [flatline.dicejar.games](https://flatline.dicejar.games/). The app is `apps/mothership`, named for the game, the way knave is Glyph Quest.

It follows the Player's Survival Guide in order: stats and saves, class, skills, loadout, then a name. After that you keep playing from the sheet. A crew keeps everyone's characters and rolls in one place. There are no accounts.

Rules MCP server: `mothership-rules`. Every rule in `src/rules` cites its page.

## What's in it

- Character creation in five steps, same order as the book. Roll stats, saves, Health, the loadout, a trinket, a patch and credits; choose the class and skills.
- Shared crews. You get an ID like `computers-jury-rigging-7f3k2a` and send the link to people. Anyone with the link can read and write the crew. It's unlisted, not secret, so don't put anything in there you'd mind losing.
- A sheet for play: Stress with a dial (MIN in the terminal sets Minimum Stress), stats and saves to roll under, Health and Wounds (INJURY in the terminal rolls the Wound table and keeps the result), the Trauma Response, the kit with weapons and stimpaks (ADD and DROP in the terminal change it), the skill tree, notes, conditions and High Score.
- A terminal on the sheet. Type `roll fear`, `panic`, `rest`, `stress +1`, `hp -3`, `credits -100`, `wound +1` or `damage rifle`, or open COMMANDS for the list. A failed Panic Check rolls the Panic table and applies the row's Stress, Minimum Stress and Condition to the sheet. A `+` or `-` at the end of a check, a Panic Check, a Rest Save or a damage roll gives Advantage or Disadvantage: the terminal rolls twice and keeps the better or worse result. The buttons on the sheet run the same actions. The Warden rolls the Death Save in secret (PSG p. 29.2), so the log only says when one is due.
- Rolls, Wounds and typed commands (ROLL also takes dice, like ROLL 1D20) go into the crew's log. You can't edit or delete log entries.
- Ships, from the Shipbreaker's Toolkit. Add one to the crew from a book stat block or as a blank manifest for a ship of your own. The manifest page keeps every field of the Ship Manifest: Jump and Class (written as J1C-II), Thrusters, Battle and Systems to roll under, Hull and Megadamage, weapons on hardpoints, upgrades, fuel, crew, oxygen, cargo, small craft and repairs. TAKE HIT applies a hit to the Hull and the Megadamage table and, once life support goes offline, rolls the oxygen left. An upgrade from the book changes the manifest when you install it and changes it back when you remove it. ROLL STARTING REPAIRS rolls the 1d5+1 maintenance issues a newly acquired ship starts with. Ship checks and hits go into the crew's log. The ship page has its own terminal across the foot of the page: type `roll battle +`, `hit 3`, `mdmg +1`, `hull -1`, `fuel -1`, `crew +2`, `o2 -10` or `add 40 crates of ore`, or open COMMANDS for the list. With an Emergency fuel leak, `fuel -1` spends 1 more (Shipbreaker's Toolkit p. 35).
- A change from another device shows on an open sheet at once.
- On a phone, the sheet splits into tabs: SHEET, SKILLS, KIT and LOG. The ship page shows links to its panels.
- The home page remembers the last five crews you opened in this browser.

## Routes

| Path                        |                                     |
| --------------------------- | ----------------------------------- |
| `/`                         | Open a crew by ID or make a new one |
| `/g/:gameId`                | A crew's characters, ships and log  |
| `/g/:gameId/c/:characterId` | One character, creation and sheet   |
| `/g/:gameId/s/:shipId`      | One ship's manifest                 |

Anything else redirects to `/`.

## Stack

React 19, TypeScript, Vite, React Router, React Aria Components, Zod, Firebase (Firestore, Hosting, optional App Check). Tests are Vitest and Playwright. Lint is ESLint with jsx-a11y.

## Running locally

Use Node 24 (see `.nvmrc`). Install once, at the repo root:

```bash
npm install
```

To try the app with no Firebase project, run it against the local emulator. It needs Java 25 and no `.env`, and the data is gone when you stop it:

```bash
npm run ms:local
```

To start the emulator with one game marked as premium, run the script below. It writes the game `supporter-demo` with `supporterUntil` (the date premium ends) one year ahead, then opens it:

```bash
npm run ms:local-sub
```

The game page's premium section shows only when `VITE_SUPPORTER` is set. `.env.production` and `.env.emulator` set it, so production builds and both emulator scripts show it. `npm run ms` hides it. The emulator scripts start no Functions emulator, so Turn on, Revoke and the password buttons fail locally. They start the Auth emulator, for the anonymous sign-in of a game password (`VITE_AUTH_EMULATOR`).

To use a real Firebase project, copy `.env.example` to `.env` and put the project's values in it:

```bash
cp apps/mothership/.env.example apps/mothership/.env
```

```bash
npm run ms
```

`VITE_APPCHECK_SITE_KEY` is optional. App Check makes Firestore refuse requests that don't come from the real site. Once it is enforced, the dev server needs a debug token: see [App Check](../../docs/firebase-project.md#6-app-check) in the Firebase project setup.

Other scripts (run with `-w apps/mothership`):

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
  main.tsx  the fonts, the stylesheets, the start of the app and the moving background. Every page, the header and the footer come from packages/app
  game.ts   the names and keys of the app, and its records: the path, the collection and the card of each
  character.tsx  the creator steps and the sheet sections of a character, made of the shared controls (loaded separately)
  ship.tsx  the sections of a ship (loaded separately)
  custom/   the parts that only Flatline has: the logo, the art of the home page, the credits of the footer, the moving background with its pause button, the heart monitor, the Stress dial, the sensor scope, the terminal, the kit tiles, the skill tree and the monitors of the crew page
  rules/    the books' rules as functions (index.ts for characters, ships.ts for ships), and their tables (data/)
  model/    the Zod schemas of a character and a ship
  lib/      terminal commands, what a button or a command does (actions.ts), the colors of a log line, the canvas, the pause of the background and vitals
  theme.css the whole look: tokens, controls, pages and the printed sheet. The HTML it styles is in packages/app/contract.txt
firestore.rules
scripts/    local-sub.ts (seeds a premium game in the emulator)
functions/  the budget kill switch, the premium Functions (made in packages/supporter/server.ts) and the count of characters (packages/supporter/seats.ts)
```

The look is a ship's terminal: green on black, pixel headings, bracketed panels and a scrolling star field you can pause. The heart monitor beats faster with Stress and goes flat at a Death Save. An Android shows a wave read in Hz instead, which runs faster and rougher with Stress. A ship has a sensor scope beside its name: the sweep pings while the transponder is on, gathers static with each point of Megadamage, stutters at Navigation offline, stops on emergency power at Dead in the water, and calls ABANDON SHIP! at 09. It shows no contacts, because the manifest keeps none. Colours and fonts are tokens at the top of `src/theme.css`. Animations stop when the system asks for reduced motion.

## Data

Firestore, no accounts. Knowing a crew's ID gets you into it, unless the crew has a password.

```
games/{gameId}                      { createdAt, schemaVersion }                      never changes from a browser
                                    supporterUntil (optional)                         Admin SDK only
                                    locked (optional)                                 Admin SDK only
games/{gameId}/members/{uid}        { at }                                            Admin SDK only
locks/{gameId}                      { salt, hash, failures, failedSince }             Admin SDK only
unlocks/{polarKeyId}                { gameId }                                        Admin SDK only
seats/{gameId}                      { held, ids }                                     Admin SDK only
games/{gameId}/characters/{id}      { name, className, health, healthMax, stress,     create, update, delete
                                      wounds, woundsMax, character, createdAt,
                                      updatedAt }
games/{gameId}/ships/{id}           { name, type, jump, shipClass, megadamage, ship,  create, update, delete
                                      createdAt, updatedAt }
games/{gameId}/rolls/{id}           { characterId, characterName, label, detail,      create only
                                      total, createdAt }
```

A game can carry a password (`locked`). The rules then let a browser into the game and its subcollections only while the browser's anonymous sign-in (Firebase Auth, no account) has a `members/{uid}` document. A missing game still reads as missing. Only the Admin SDK writes `locked`, `members` and `locks/{gameId}` (the password's salt and hash), and no browser reads `members` or `locks`. In a premium game, the game page shows the shared `GameLockSection` (`packages/app/Premium.tsx`) above the premium section: it sets, changes or removes the password through the `gameLock` Function, which signs the browser in anonymously first and makes it the only member. A read that the rules refuse shows the shared `LockedGame` in place of the page: the password goes to `gameUnlock`, which adds the browser to `members`, and "Forgot the password?" sends the supporter code (or the owner code) that holds the game's premium and a new password to `gameLockReset`. Ten wrong passwords in 15 minutes stop the tries on that game until the 15 minutes end. When premium ends, `supporterRefresh` and `supporterRevoke` remove `locked`, `members` and the lock, so the game opens again. `LockedGame` calls `supporterRefresh` once, so a locked game opens as soon as someone visits after premium ended. The app styles both components in `src/theme.css`. `packages/app/firebase.ts` starts Firebase Auth at load (`startAuth` in `packages/app/auth.ts`), so a member's reads carry its sign-in.

The first seven fields of a character are a copy of what the crew page lists, so listing never parses a sheet. `character` is the sheet itself (`src/model/character.ts`). The rules don't let anyone list crews or delete a crew or a roll. Anyone with the link can delete a character, and that can't be undone. A character left within the app before anything was rolled, chosen or written is deleted, so the crew doesn't fill with empty cards. The delete checks the stored sheet is still blank, so one that another tab has filled in since is kept. Every write is checked against an allowed set of keys, string lengths and number ranges.

Premium comes from a Polar subscription, the same as in Glyph Quest: the `supporterActivate`, `supporterRevoke` and `supporterRefresh` Functions, the owner code, and the one-day lease on `supporterUntil` work as its README says (`apps/knave/README.md`, "Data"). Premium features show only in builds with `VITE_SUPPORTER`, and only while the game's `supporterUntil` is in the future. The game page shows the shared `SupporterSection` (`packages/app/Premium.tsx`) last, styled in `src/theme.css`. It is open while premium is off, and closed under "Premium: Active" once premium is on. A star after the name of the crew marks a premium game. While premium is on, the game page also shows the shared `GameBackup`: a backup file of every character and the roll log (`exportGame` in `@dice-jar/firebase`), and a way to add characters back from one. A character the game already has, by its ID, is not added again. A backup of another game adds its characters with new IDs. Ships are not in the backup yet. The pages of a character and a ship also show a "PRINT / PDF" button that opens the browser's print dialog; the end of `src/theme.css` gives the printed sheet light paper and hides the page chrome, the last roll and the terminal. The browser's own Print menu still works without premium. The roll log shows the newest 50 rolls. In a premium game, a "Show older rolls" button under it reads 50 more each time (`olderRolls` in `@dice-jar/firebase`, joined to the live list by `useOlderPages` in `packages/app`). Only the browser holds a free game to 50: the rules let anyone read every roll. A free game holds 5 characters (`FREE_CHARACTERS` in `packages/app/Premium.tsx`): at 5 or more, "New character" is off and a note says why. A game that already has more keeps them. Premium lifts the limit. The browser alone checks it (issue #297).

A ship works the same way: its first five fields are a copy of what the crew page lists, and `ship` is the manifest from the Shipbreaker's Toolkit (`src/model/ship.ts`). Anyone with the link can delete a ship, and that can't be undone. A roll from a ship keeps the ship's ID and name in `characterId` and `characterName`, so the log links to it.

A free game holds 5 characters, and the rules enforce it. It works as the README of Glyph Quest says (`apps/knave/README.md`, "Data").

`firestore.rules` is written from the schemas in `src/model/`, so do not edit it. After a change of a schema, run `npx vitest run src/firestore.rules.test.ts -u` and read the diff of the rules. A new field is `.optional()` in the schema for one release, and the next release uses it. A sheet holds at most 30 keys. When a character saves, it only sends the fields that changed since that tab last read or wrote them.

## Deploying

Pushing to `main` runs [deploy-mothership.yml](../../.github/workflows/deploy-mothership.yml), which calls the shared [deploy-firebase.yml](../../.github/workflows/deploy-firebase.yml): build, deploy Firestore rules, deploy Functions (only when `functions/` or a shared file it bundles changed), deploy Hosting to the `flatline-cac94` project. The site is at [flatline.dicejar.games](https://flatline.dicejar.games/), a custom domain set in the Firebase console → Hosting.

Rules go out before the new build, and tabs that are already open keep running the old build for a while. So the rules have to accept writes from both builds at once. Adding a field takes two releases (allow it, then use it), and removing one also takes two (stop writing it, then stop allowing it). After a deploy, an old tab may ask for a file that no longer exists. The app reloads once. If it fails again within a few seconds, it shows the error instead of reloading forever.

The workflow needs these repository secrets: `MOTHERSHIP_FIREBASE_API_KEY`, `MOTHERSHIP_FIREBASE_AUTH_DOMAIN`, `MOTHERSHIP_FIREBASE_PROJECT_ID`, `MOTHERSHIP_FIREBASE_STORAGE_BUCKET`, `MOTHERSHIP_FIREBASE_MESSAGING_SENDER_ID`, `MOTHERSHIP_FIREBASE_APP_ID`, `MOTHERSHIP_APPCHECK_SITE_KEY` and `FIREBASE_SERVICE_ACCOUNT_FLATLINE_CAC94`. The premium Functions also need the Firebase secrets `POLAR_TOKEN` and `OWNER_CODE` (docs/firebase-project.md, step 6b). They must be stored before the first deploy with the premium Functions, or the Functions deploy fails. The service account's roles, and the other one-time setup of the `flatline-cac94` project, are in [docs/firebase-project.md](../../docs/firebase-project.md). The `firebase-tools` version and the hosting action are pinned and have to be bumped by hand. Dependabot does the other Actions.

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

Mothership is by Tuesday Knight Games. This app is an independent production of J. Garrett Vorbeck and is not affiliated with Tuesday Knight Games. The code is MIT, from the root `LICENSE`; the game's content (its rules, the class, skill and table data in `src/rules/data`, names and trademarks) stays with its owners. See [NOTICE](NOTICE).
