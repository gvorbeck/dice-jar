# Stonetop (Hearthfire)

Hearthfire is a companion for [Stonetop](https://www.kickstarter.com/projects/1956101682/stonetop), the tabletop RPG by Jeremy Strandberg. The app is `apps/stonetop`, and it runs on the web as Hearthfire at [hearthfire.camp](https://hearthfire.camp). Your whole party can manage characters, share game state and look up playbook content from the browser. There are no accounts.

Rules MCP server: `stonetop-rules`.

## What's in it

- Shared games. You create a game and share its link. An ID you choose gets a short random ending, so that nobody can guess it. Anyone with the link can join. It's unlisted, not secret, so don't put anything in there you'd mind losing.
- Character sheets: one digital playbook for each playbook the app supports. The fields save as you type. Each player can arrange the order of a sheet's sections, and that order is kept in their own browser only.
- Custom arcana. A player writes their own minor or major arcanum with a name, tags, a description, and any mix of text boxes, checkbox lists and checkbox tracks. It saves in the character's `data.customArcana`, marks included.
- A GM playbook and a steading playbook for quick reference during play. The GM playbook has a Threats tab: write up each threat with its type, tracker, instinct, grim portents, impending doom and stakes, tick portents as they happen, move a threat between trackers, and cross it off when it ends.
- Places and NPCs on the steading playbook. A place has a name, tags and notes. An NPC has tags and relationships, and can link to a place. A map shows who is linked to whom.
- Free dice on every page: the players' sheets, the GM playbook and the steading playbook. Each roll goes to the roll log.
- Live sync. Firestore keeps every player's view up to date without a page refresh.
- One character for each playbook. The game page offers only the playbooks that nobody has, and the server refuses a second one. The list of characters has a grip and two buttons on each row, and they set the order for the whole table.
- A roll log for each game. The server keeps every roll, and the game page shows the newest 50. A premium game pages back through older rolls, 50 at a time. Only the browser holds a free game to 50: the rules let anyone read every roll.
- A free game holds 5 characters (`FREE_CHARACTERS` in `@dice-jar/supporter`). A game that already has more keeps them, but adds no more. Premium lifts the limit. The browser alone checks it (issue #297).
- Premium, from a Polar subscription: game export and import, a print button on the character sheet, the whole roll log, and more than 5 characters, for everyone in a premium game.

## Routes

| Path                        |                                                                         |
| --------------------------- | ----------------------------------------------------------------------- |
| `/`                         | Home: make a game, or open one by its ID                                |
| `/g/:gameId`                | The game: name, links to the playbooks, characters, roll log            |
| `/g/:gameId/gm`             | The GM playbook (tabs: Reference, Session, Threats, World, Move Search) |
| `/g/:gameId/steading`       | The steading playbook (tabs: Steading, Seasons, Improvements, People)   |
| `/g/:gameId/c/:characterId` | One character's sheet                                                   |

The old addresses start with `/game/`. They forward to the new ones for six months after the release, because links are in chats. An old character link names the playbook, and the app finds the character that has it.

Any other address in the app opens Home.

## Stack

React 19, TypeScript, Vite, React Router, React Aria Components, plain CSS with tokens, Firebase (Firestore, Hosting, Functions, optional App Check). Tests are Vitest and Playwright with axe, plus the Firestore rules emulator.

## Running locally

Use Node 24 (see `.nvmrc`). Install once, at the repo root:

```bash
npm install
```

To try the app with no Firebase project, run it against the local emulator. It needs Java 25 and no `.env`, and the data is gone when you stop it:

```bash
npm run st:local
```

To start the emulator with one game marked as premium, run the script below. It writes the game `supporter-demo` with `supporterUntil` (the date premium ends) one year ahead, then opens it:

```bash
npm run st:local-sub
```

The game page's premium section shows only when `VITE_SUPPORTER` is set. `.env.emulator` and `.env.production` set it. The emulator scripts start no Functions emulator, so Turn on, Revoke and the password buttons fail locally. They start the Auth emulator, for the anonymous sign-in of a game password (`VITE_AUTH_EMULATOR`).

To use the real Firebase project, copy `.env.example` to `.env` and put the project's values in it:

```bash
cp apps/stonetop/.env.example apps/stonetop/.env
```

```bash
npm run st
```

`VITE_APPCHECK_SITE_KEY` is optional. App Check makes Firestore refuse requests that don't come from the real site. Once it is enforced, the dev server needs a debug token: see [App Check](../../docs/firebase-project.md#6-app-check) in the Firebase project setup.

Other scripts (run with `-w apps/stonetop`):

|                      |                                                                         |
| -------------------- | ----------------------------------------------------------------------- |
| `npm run build`      | Typecheck, then build to `dist/`                                        |
| `npm run preview`    | Serve the build                                                         |
| `npm test`           | Run the tests once (Firebase is mocked, no `.env` needed)               |
| `npm run check`      | Lint, typecheck, unused code (knip), unit tests with the coverage floor |
| `npm run test:rules` | `firestore.rules` against the emulator (needs Java 25)                  |
| `npm run test:e2e`   | Playwright and the emulator; axe scan of each page, desktop and phone   |

The admin scripts (`backup`, `restore`, `audit-backup`, `migrate-games`, `delete-game` and others) are described in [MIGRATION.md](MIGRATION.md).

## Where things are

```
src/
  main.tsx    starts the app with the shared pages, and lists the old pages
  game.ts     what the shared pages need to know about the game
  panels.tsx  the sections that only this game has on the Game page
  steading.tsx, residents.tsx     the steading playbook
  gm.tsx, threats.tsx, move-search.tsx  the GM playbook
  character.tsx  draft of the new character sheet (issue 257). It makes a new character
  custom/     components with their own markup: shared notes, relationship map, book pages, hero, credits
  theme.css   the look of the shared pages
  ui/         design-system kit and frame of the old pages (Input, PageLayout, Toast, GameGuard, RepeaterField, ...)
  character/  character sheet sections and per-playbook overrides
  gm-playbook/  the book pages of the GM playbook, and the data of the steading's people, places and improvements
  playbook/   parts shared by the playbook pages (notes editor, layout)
  pages/      the old character page (CharacterPlaybook), and the forwards of old links
  lib/        non-visual code: Firestore access (steadingStore, gmStore, notes, useGame for the character page), dice, parsing
  model/      shared TypeScript types
  rules/      game data: moves, arcana, character creation
  styles/     tokens.css and app.css (it imports parts/, in cascade order), the look of the old pages
firestore.rules
functions/    the budget kill switch, and the premium Functions (made in packages/supporter/server.ts)
scripts/      admin scripts (backup, restore, migration), and local-sub.ts (seeds a premium game in the emulator)
```

## Data

Firestore, no accounts. Knowing a game's ID gets you into it, unless the game has a password. A game keeps its characters and dice rolls in their own documents ([MIGRATION.md](MIGRATION.md) has the history):

```
games/{gameId}                    name, createdAt, schemaVersion: 2, content, iWonder, steading, notes, notesLocks, restoreToken
                                  characters: []   (kept empty)
                                  supporterUntil, locked (optional, Admin SDK only)
games/{gameId}/members/{uid}      at   (Admin SDK only)
locks/{gameId}                    salt, hash, failures, failedSince   (Admin SDK only)
games/{gameId}/characters/{id}    id, name, playbook, level, data, order
games/{gameId}/threats/{id}       id, name, type, tracker, order, and optionally instinct, description, portents, impendingDoom, stakes, crossedOff
games/{gameId}/rolls/{id}         id, characterId, characterName, moveName, stat, dice, mod, total, mode, band, createdAt, order, and optionally resource, dropped, burned, notation, breakdown
unlocks/{polarKeyId}              gameId   (Admin SDK only)
```

Browsers cannot list games or delete a game. They can create, change and delete that game's characters, rolls and threats (deleting is how a character is removed), and the rules do not cap the party size.

The `id` of a character added online is its playbook name, so the server holds one character of each playbook. A character added offline gets a random `id`.

A game can carry a password (`locked`). The rules then let a browser into the game and its subcollections only while the browser's anonymous sign-in (Firebase Auth, no account) has a `members/{uid}` document. A missing game still reads as missing. Only the Admin SDK writes `locked`, `members` and `locks/{gameId}` (the password's salt and hash), and no browser reads `members` or `locks`. In a premium game, the game page shows the shared `GameLockSection` (`packages/supporter/browser.tsx`) above the premium section: it sets, changes or removes the password through the `gameLock` Function, which signs the browser in anonymously first and makes it the only member. A read that the rules refuse shows the shared `LockedGame` in place of the page: the password goes to `gameUnlock`, which adds the browser to `members`, and "Forgot the password?" sends the supporter code (or the owner code) that holds the game's premium and a new password to `gameLockReset`. Ten wrong passwords in 15 minutes stop the tries on that game until the 15 minutes end. When premium ends, `supporterRefresh` and `supporterRevoke` remove `locked`, `members` and the lock, so the game opens again. `LockedGame` calls `supporterRefresh` once, so a locked game opens as soon as someone visits after premium ended. The app styles both components in `styles/parts/`. `src/lib/firebase.ts` starts Firebase Auth at load (`startAuth` in `@dice-jar/supporter/auth`), so a member's reads carry its sign-in.

The two playbooks save only what changed (`lib/steadingStore.ts`, `lib/gmStore.ts`). A plain field is written at once and waits on the device while there is no connection. The lists of people, places and improvements merge by `id` in a transaction, so two devices can add a resident at the same time. A transaction needs the server: without a connection, a changed list waits in the open tab, and the page shows "Saving…" until it is saved.

A threat is one document of the GM playbook's Threats tab. `type` is one of the eight threat types of the book: `affliction`, `beast`, `institution`, `macguffin`, `magical-entity`, `rabble`, `villain` or `wildcard`. `tracker` is `homefront`, `nearby` or `distant`. A threat holds at most 10 portents.

The game's `steading` holds `places`: a list of places, each with an `id`, a `name`, and optional `tags` and `notes`. An NPC in `residents` or `neighbors` has optional `tags` and a `placeId` that holds the id of a place. A steading that has no `places` yet shows the six starting places and the places of its old `placesOfInterest` list. The first save of any place writes the whole list. `placesOfInterest` is never written again.

The game's `steading` holds a free-text note for each season: `springNotes`, `summerNotes`, `autumnNotes` and `winterNotes`, all optional. Each note saves to its own field, so editing one season never overwrites another.

`firestore.rules` limits what can be written. The game document takes only the fields above, and a character or roll only the fields listed for it, with bounded sizes. If you add a field, add it to that list in the rules first and ship that in a release before the app writes it. `src/lib/__tests__/rulesAgree.test.ts` fails when a character or roll the app writes has a field the rules' list lacks, and when the backup import check's limits differ from the rules'. It does not check the fields of the game document.

## Deploying

Pushing to `main` runs [deploy-stonetop.yml](../../.github/workflows/deploy-stonetop.yml), which calls the shared [deploy-firebase.yml](../../.github/workflows/deploy-firebase.yml): build, deploy Firestore rules, deploy Functions (only when `functions/` or a shared file it bundles changed), deploy Hosting to the `stonetop-d76fb` project.

Rules go out before the new build, and tabs that are already open keep running the old build for a while. So the rules have to accept writes from both builds at once. Adding a field takes two releases (allow it, then use it), and removing one also takes two (stop writing it, then stop allowing it). After a deploy, an old tab may ask for a file that no longer exists. The app reloads once. If it fails again within a few seconds, it shows the error instead of reloading forever.

The workflow needs these repository secrets: `STONETOP_FIREBASE_API_KEY`, `STONETOP_FIREBASE_AUTH_DOMAIN`, `STONETOP_FIREBASE_PROJECT_ID`, `STONETOP_FIREBASE_STORAGE_BUCKET`, `STONETOP_FIREBASE_MESSAGING_SENDER_ID`, `STONETOP_FIREBASE_APP_ID`, `STONETOP_APPCHECK_SITE_KEY` and `FIREBASE_SERVICE_ACCOUNT_STONETOP_D76FB`. Without `STONETOP_APPCHECK_SITE_KEY`, App Check stays off. The premium Functions also need the Firebase secrets `POLAR_TOKEN` and `OWNER_CODE` (docs/firebase-project.md, step 6b). They must be stored before the first deploy with the premium Functions, or the Functions deploy fails. The service account's roles are in [docs/firebase-project.md](../../docs/firebase-project.md).

| Function            | Region   | Does                                                            |
| ------------------- | -------- | --------------------------------------------------------------- |
| `budgetKillSwitch`  | us-east1 | Turns billing off at the $5 budget                              |
| `supporterActivate` | us-east1 | Turns premium on for a game with a Polar code                   |
| `supporterRevoke`   | us-east1 | Turns premium off for a game and frees the code                 |
| `supporterRefresh`  | us-east1 | Renews a game's premium while the subscription is active        |
| `gameLock`          | us-east1 | Sets, changes or removes a premium game's password              |
| `gameUnlock`        | us-east1 | Lets a browser into a locked game with its password             |
| `gameLockReset`     | us-east1 | Sets a new password with the code that holds the game's premium |

Premium comes from a Polar subscription, the same as in Glyph Quest: the `supporterActivate`, `supporterRevoke` and `supporterRefresh` Functions, the owner code, and the one-day lease on `supporterUntil` work as its README says (`apps/knave/README.md`, "Data"). A browser cannot write `supporterUntil`: it is not in the rules' list of game fields. Premium features show only in builds with `VITE_SUPPORTER`, and only while `supporterUntil` is in the future. The game page shows the shared `SupporterSection` (`packages/supporter/browser.tsx`) last, styled in `styles/parts/`. It is open while premium is off, and closed under "Premium: Active" once premium is on. A hearth flame after the title marks a premium game. While premium is on, the game page has the section "Backup and restore". The export leaves `supporterUntil` out of the file, and a restore keeps the value the game has, so premium stays with the game. A restore replaces the whole game, and saves the game of now to a file first. The character sheet shows Print / PDF, which prints the open tab with `styles/print.css`.

If the site is shut off for going over budget, follow [docs/budget-shutoff.md](../../docs/budget-shutoff.md).

## Legal

This app is unofficial fan content. Stonetop is designed by Jeremy Strandberg, and all game content belongs to its owners. The app is not affiliated with or endorsed by the Stonetop team. The contents of this directory are © [J. Garrett Vorbeck](https://iamgarrett.com), excepting the Stonetop intellectual property. The code is MIT (the root [LICENSE](../../LICENSE)). The Stonetop content and trade dress are covered by [NOTICE](NOTICE).

The playbook icons, Seasons Change move icons, and monster and artifact icons are part of the Stonetop trade dress. They are used with permission, and they are under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) with attribution. Jeremy Strandberg has [confirmed](https://discord.com/channels/538756448914767872/825767574176137226/1506483106109063208) that the trade dress is free to use in fan projects on that condition. Maps and illustrations by Lucie Arnoux are copyright and are not included in this project.
