# Glyph Quest

Glyph Quest is a character creator and party tracker for Knave 2nd Edition. It is going to run at [glyph.quest](https://glyph.quest/) and [knave.dicejar.games](https://knave.dicejar.games/). The app is `apps/knave`, named for the game, the way bfrpg is Codex Quest.

It follows PC Creation in order: abilities and hit points, careers, gear, then a name and description. After that you keep playing from the sheet. A game keeps everyone's characters and rolls in one place. There are no accounts.

Rules MCP server: `knave-rules`. Every rule in `src/rules` cites its page.

## What's in it

- Character creation in four steps, same order as the book. Roll 3d6 for abilities, careers, coins and spell books, or choose.
- Shared games. You get an ID like `gravedigger-brewer-7f3k2a` and send the link to people. Anyone with the link can read and write the game. It's unlisted, not secret, so don't put anything in there you'd mind losing.
- A sheet for play: HP, wounds and item slots (gear and coins fill slots, wounds fill them from the top), Armor Class, XP and level-ups, coins, gear, notes. Rest and safe-haven buttons.
- Checks, attacks and free dice (`2d6+1`), with every roll in the game's log. You can't edit or delete log entries.
- The home page remembers the last five games you opened in this browser.

Left out for now: a GM screen, standalone sheets, and spell and item descriptions (the sheet shows names and points at the book).

## Routes

| Path                        |                                     |
| --------------------------- | ----------------------------------- |
| `/`                         | Open a game by ID or make a new one |
| `/g/:gameId`                | A game's characters and roll log    |
| `/g/:gameId/c/:characterId` | One character, creation and sheet   |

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
npm run kn:local
```

To start the emulator with one game marked as premium, run the script below. It writes the game `supporter-demo` with `supporterUntil` (the date premium ends) one year ahead, then opens it:

```bash
npm run kn:local-sub
```

The game page's premium section shows only when `VITE_SUPPORTER` is set. `.env.production` and `.env.emulator` set it, so production builds and both emulator scripts show it. `npm run kn` hides it. The emulator scripts start no Functions emulator, so Turn on, Revoke and the password buttons fail locally. They start the Auth emulator, for the anonymous sign-in of a game password (`VITE_AUTH_EMULATOR`).

To use the real Firebase project, copy `.env.example` to `.env` and put the project's values in it:

```bash
cp apps/knave/.env.example apps/knave/.env
```

```bash
npm run kn
```

`VITE_APPCHECK_SITE_KEY` is optional. App Check makes Firestore refuse requests that don't come from the real site. Once it is enforced, the dev server needs a debug token: see [App Check](../../docs/firebase-project.md#6-app-check) in the Firebase project setup.

Other scripts (run with `-w apps/knave`):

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
  custom/   the art of the home page, the credits of the footer
  rules/    the book's rules as functions (core.ts, also for the bot; index.ts; results.ts for what a button does), and its tables (data/)
  model/    the Zod schema of a character
  theme.css the whole look: tokens, controls, pages and the printed sheet. The HTML it styles is in packages/app/contract.txt
scripts/    local-sub.ts (seeds a premium game in the emulator)
firestore.rules
functions/  the budget kill switch, the premium Functions (made in packages/supporter/server.ts), the count of characters (packages/supporter/seats.ts), and the Discord bot
```

The look follows the book: one-ink pages, blackletter headings, small-caps labels, a black bar over each box. Colours and fonts are tokens in `src/theme.css`, with a dark scheme for screens only, so a printed sheet stays light.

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
games/{gameId}/characters/{id}      { name, careers, level, hp, hpMax,                create, update, delete
                                      character, createdAt, updatedAt }
games/{gameId}/rolls/{id}           { characterId, characterName, label, detail,      create only
                                      total, createdAt }                                characterId is '' for bot rolls with no claim
gameSecrets/{gameId}                { webhookUrl, webhookName, updatedAt }            Admin SDK only
discordGuilds/{guildId}             { gameId, linkedBy, linkedAt, pass? }             Admin SDK only
discordClaims/{gameId}_{userId}     { gameId, userId, characterId, claimedAt }        Admin SDK only
```

A game can carry a password (`locked`). The rules then let a browser into the game and its subcollections only while the browser's anonymous sign-in (Firebase Auth, no account) has a `members/{uid}` document. A missing game still reads as missing. Only the Admin SDK writes `locked`, `members` and `locks/{gameId}` (the password's salt and hash), and no browser reads `members` or `locks`. In a premium game, the game page shows the shared `GameLockSection` (`packages/app/Premium.tsx`) above the premium section: it sets, changes or removes the password through the `gameLock` Function, which signs the browser in anonymously first and makes it the only member. A read that the rules refuse shows the shared `LockedGame` in place of the page: the password goes to `gameUnlock`, which adds the browser to `members`, and "Forgot the password?" sends the supporter code (or the owner code) that holds the game's premium and a new password to `gameLockReset`. Ten wrong passwords in 15 minutes stop the tries on that game until the 15 minutes end. When premium ends, `supporterRefresh` and `supporterRevoke` remove `locked`, `members` and the lock, so the game opens again. `LockedGame` calls `supporterRefresh` once, so a locked game opens as soon as someone visits after premium ended. The app styles both components in `src/theme.css`. `packages/app/firebase.ts` starts Firebase Auth at load (`startAuth` in `packages/app/auth.ts`), so a member's reads carry its sign-in.

`supporterUntil` is the time premium ends, in milliseconds since 1970 (as `Date.now()` gives it). Only the Admin SDK (server access to Firebase that skips the rules) writes it. For a local game that has it, see `kn:local-sub` under "Running locally".

Premium comes from a Polar subscription. Polar emails the supporter a code (a license key). The `supporterActivate` Function checks the code with Polar, writes `unlocks/{polarKeyId}` and sets `supporterUntil` one day ahead. The unlock ties one code to one game. Its ID is Polar's key ID, which stays the same when the supporter makes a new code in Polar's customer page. Polar codes for a subscription carry no end date, so the date is a one-day lease: once it has passed, the page calls `supporterRefresh`, which asks Polar again and moves the date one day ahead while the subscription is active. `supporterRevoke` needs the code again. It deletes the unlock and `supporterUntil`. The subscription and the code stay valid. The owner code (the `OWNER_CODE` secret) works in the same box with no subscription: its unlock is `unlocks/owner-{hash of the code}-{gameId}`, so it turns premium on in any number of games, `supporterRefresh` renews it without asking Polar, and the same code revokes it. A new `OWNER_CODE` ends premium for every game on the old one at its next refresh. The game page shows the section last, with the shared `SupporterSection` (`packages/app/Premium.tsx`), styled in `src/theme.css`. It is open while premium is off, and closed under "Premium: Active" once premium is on. A crown after the game's name marks a premium game. The section links to Polar's checkout while premium is off, and to Polar's customer page, where a supporter cancels or sees a lost code again. While premium is on, the game page also shows the shared `GameBackup`: a backup file of every character and the roll log (`exportGame` in `@dice-jar/firebase`), and a way to add characters back from one. A character the game already has, by its ID, is not added again. A backup of another game adds its characters with new IDs. The check is in the browser only. The character page also shows a "Print / PDF" button that opens the browser's print dialog; `styles/print.css` gives the printed sheet light paper and hides the page chrome and the roller. The browser's own Print menu still works without premium. The roll log shows the newest 50 rolls. In a premium game, a "Show older rolls" button under it reads 50 more each time (`olderRolls` in `@dice-jar/firebase`, joined to the live list by `useOlderPages` in `packages/app`). Only the browser holds a free game to 50: the rules let anyone read every roll. A free game holds 5 characters (`FREE_CHARACTERS` in `packages/app/Premium.tsx`): at 5 or more, "New character" is off and a note says why. A game that already has more keeps them. Premium lifts the limit. The browser alone checks it (issue #297).

The first five fields of a character are a copy of what the game page lists, so listing never parses a sheet. `character` is the sheet itself (`src/model/character.ts`). The rules don't let anyone list games or delete a game or a roll. Anyone with the link can delete a character, and that can't be undone. A character left within the app before anything was placed, rolled, chosen or written is deleted, so the game doesn't fill with empty cards. The delete checks the stored sheet is still blank, so one that another tab has filled in since is kept. Other cleanup has to be done by hand with admin access. Every write is checked against an allowed set of keys, string lengths and number ranges, so a roll can't come in as 10,000,000 or an ability score as 11.

The rules can't walk a list, so one gear item's fields are not bounded beyond the 60-item cap. They can't count documents either, so there's no cap on characters or rolls per game. App Check is the only thing that helps with that.

A free game holds 5 characters, and premium has no limit. The rules cannot count documents, so the `characterMade` and `characterGone` Functions (`packages/supporter/seats.ts`) write the count to `seats/{gameId}`, and the rules refuse a new character past the limit. The count arrives after the character, so two characters made at the same moment can go one past it. A game that no Function has counted yet has no limit until its next new character. Undo of a deleted character always works.

`firestore.rules` is written from the schemas in `src/model/`, so do not edit it. After a change of a schema, run `npx vitest run src/firestore.rules.test.ts -u` and read the diff of the rules. A new field is `.optional()` in the schema for one release, and the next release uses it. A sheet holds at most 30 keys.

When a character saves, it only sends the fields that changed since that tab last read or wrote them. Two people editing different parts of one sheet won't overwrite each other. If they edit the same field, whoever saves last wins. A sheet that's open takes in what someone else saved, such as damage from Discord; a field changed in both places keeps this tab's value.

## Deploying

Pushing to `main` runs [deploy-knave.yml](../../.github/workflows/deploy-knave.yml), which calls the shared [deploy-firebase.yml](../../.github/workflows/deploy-firebase.yml): build, deploy Firestore rules, deploy Functions (only when `functions/` or a shared file it bundles changed), deploy Hosting to the `glyph-quest` project. The Firebase project is the old Glyph Quest one, so both domains are Hosting custom domains of its site: `knave.dicejar.games` and `glyph.quest` (add `knave` to the DNS of dicejar.games, then add both in the Firebase console → Hosting).

Rules go out before the new build, and tabs that are already open keep running the old build for a while. So the rules have to accept writes from both builds at once. Adding a field takes two releases (allow it, then use it), and removing one also takes two (stop writing it, then stop allowing it). After a deploy, an old tab may ask for a file that no longer exists. The app reloads once. If it fails again within a few seconds, it shows the error instead of reloading forever.

The workflow needs these repository secrets: `KNAVE_FIREBASE_API_KEY`, `KNAVE_FIREBASE_AUTH_DOMAIN`, `KNAVE_FIREBASE_PROJECT_ID`, `KNAVE_FIREBASE_STORAGE_BUCKET`, `KNAVE_FIREBASE_MESSAGING_SENDER_ID`, `KNAVE_FIREBASE_APP_ID`, `KNAVE_APPCHECK_SITE_KEY` and `FIREBASE_SERVICE_ACCOUNT_GLYPH_QUEST`. The premium Functions also need the Firebase secrets `POLAR_TOKEN` and `OWNER_CODE` (docs/firebase-project.md, step 6b). The service account's roles, and the other one-time setup of the `glyph-quest` project, are in [docs/firebase-project.md](../../docs/firebase-project.md). The `firebase-tools` version and the hosting action are pinned and have to be bumped by hand. Dependabot does the other Actions.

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
| `discordWebhook`                 | us-east1    | Game page Discord section: connect, disconnect, status          |
| `rollToDiscord`                  | us-central1 | Posts each new roll from the site to the game's webhook         |
| `discordBot`                     | us-east1    | Discord's Interactions Endpoint for `/gq`                       |
| `keepBotWarm`                    | us-east1    | Pings `discordBot` every 5 minutes, against cold starts         |

If the site is shut off for going over budget, follow [docs/budget-shutoff.md](../../docs/budget-shutoff.md).

## Discord bot

`/gq` plays a character from Discord. It is part of premium: every command checks the game's premium, and renews a lease that ran out. When the renewal takes more than 1.5 seconds, the command changes nothing and asks the player to try again. Code: `functions/src/bot.ts` (commands), `commands.ts` (what's registered), and `packages/discord-bot` for linking, passwords and claims, as in Delta Green.

| Command                                                           | Does                                                                                     |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `/gq link game: [password:]` / `/gq unlink`                       | Links this Discord server to a game. Needs _Manage Channels_.                            |
| `/gq claim character:` / `/gq unclaim [character:]`               | Pick the character you play. Taking or releasing someone else's needs _Manage Channels_. |
| `/gq roll test: [difficulty:] [ac:] [advantage:]` (short `/gq r`) | A check, or an attack when `ac` is given (pp. 6-7, 20). `test:2d6+1` rolls plain dice.   |
| `/gq damage dice: [direct:]` (short `/gq d`)                      | Damage comes off HP, then fills wounds. Direct damage goes to wounds (p. 6).             |
| `/gq rest [safe:]`                                                | HP returns to its maximum. In a safe haven one wound heals (p. 6).                       |
| `/gq sheet`                                                       | HP, wounds, AC, abilities and slots, only to you.                                        |

The bot answers a link command with a password privately, so the channel does not see the password.

Each roll, damage and rest goes into the game's roll log. An open sheet shows the change.

In a premium game, the game page has a Discord section (the shared `DiscordWebhook`, `packages/app/DiscordWebhook.tsx`). A webhook connected there gets every roll made on the site. The bot's rolls then post there too, and the player gets a private copy where they typed. The address is stored in `gameSecrets/{gameId}`, and no browser reads it. Posting stops when premium ends, and starts again if premium comes back. `rollToDiscord` runs in `us-central1`, because the database is in `nam5`.

The Discord application's public key is `DISCORD_PUBLIC_KEY` in `functions/.env.glyph-quest`. It is public, so it is committed. While it is empty the bot refuses every request. The one-time setup is in [docs/firebase-project.md](../../docs/firebase-project.md#6d-discord-bot-apps-with-discordbot). Register the command, and again after it changes:

```bash
npm --prefix apps/knave/functions run discord:register
```

## Legal

Knave is by Ben Milton, with art by Peter Mullen. Glyph Quest is an independent production of J. Garrett Vorbeck and is not affiliated with Questing Beast LLC. The contents of this directory are © [J. Garrett Vorbeck](https://iamgarrett.com), excepting the game's own content. See [NOTICE](NOTICE).
