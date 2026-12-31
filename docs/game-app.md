# Game app guide

What Corpseroll, Delta Green, Flatline, Glyph Quest and Hearthfire have in common. `packages/app` makes their pages, so a fact in this file is true for each of them. The README of an app has only what is different there.

Codex Quest (`apps/bfrpg`) does not use the shared pages. Its README stands alone. The steps to make a new game are in [new-game.md](new-game.md).

## Pages

| Path                | Page                                                                                         |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `/`                 | Home: open a game by its ID, or make a new one. It remembers the last five games you opened. |
| `/g/:gameId`        | Game: the characters, the roll log, the backup, the password and premium                     |
| `/g/:gameId/c/:id`  | A character: the creator if the game has one, then the sheet                                 |
| `/g/:gameId/<path>` | A record that only some games have, such as a ship. `path` is in `game.ts`.                  |

Any other address opens Home.

- There are no accounts. A game has an ID such as `gravedigger-brewer-7f3k2a`. Anyone with the link can read and change the game, and delete its characters. The link is unlisted, not secret.
- A new game shows its ID once, in a window with a copy button. Nothing else leads back to a game on another device.
- A sheet saves as you type, and it shows a change from another device at once. Undo takes back one step at a time. A change from elsewhere ends the steps, so Undo never takes back what another person or the Discord bot did.
- Each roll goes into the roll log of the game. The page has no way to edit or delete an entry.
- A character that is left blank is deleted, so the game does not fill with empty cards. The delete first checks that no other tab has filled it in.

## Stack

React 19, TypeScript, Vite, React Router, React Aria Components, Zod and Firebase (Firestore, Hosting, Functions, App Check). The tests are Vitest and Playwright. The lint is ESLint with jsx-a11y.

## Local use

Install once, at the root of the repo, with Node 24:

```bash
npm ci
```

Each app has a short name for its scripts: `mb` (Corpseroll), `dg` (Delta Green), `ms` (Flatline), `kn` (Glyph Quest), `st` (Hearthfire). The examples use `kn`.

To run an app with no Firebase project, use the local emulator. It needs Java 25 and no `.env`. The data is gone when you stop it:

```bash
npm run kn:local
```

To start the emulator with a premium game (not for `dg`, which has no premium). The script makes the game `supporter-demo` and opens it:

```bash
npm run kn:local-sub
```

The emulator scripts start no Functions. The buttons that call a Function fail there: premium, password and Discord.

To use the real Firebase project, copy `.env.example` to `.env` in the directory of the app, and put the values of the project in it:

```bash
npm run kn
```

`VITE_APPCHECK_SITE_KEY` in `.env` is optional. Once App Check is enforced, the dev server needs a debug token: see [App Check](firebase-project.md#6-app-check).

Scripts of one app (add `-w apps/<app>`):

| Script               | Does                                                               |
| -------------------- | ------------------------------------------------------------------ |
| `npm run build`      | Types, then a build of the site to `dist/`, and of the Functions   |
| `npm run preview`    | Serves the build                                                   |
| `npm test`           | The unit tests                                                     |
| `npm run check`      | Lint, types, unused code, and the unit tests with a coverage floor |
| `npm run test:rules` | `firestore.rules` against the emulator (Java 25)                   |
| `npm run test:e2e`   | Browser tests and the accessibility scan (Java 25)                 |

## Files

```
src/
  main.tsx        the fonts, the stylesheets and the start of the app
  game.ts         the names and keys of the app, and its records: the path, the collection and the card of each
  character.tsx   the creator steps and the sheet sections, made of the shared controls
  custom/         the parts that only this game has: the art of Home, the credits of the footer, and more
  rules/          the rules of the book as functions, and its tables. Each one names its page
  model/          the Zod schemas of the records
  theme.css       the whole look, on the screen and on paper
test/             a stored record of an older build, and the tests of firestore.rules
e2e/              the browser tests
scripts/          local-sub.ts: makes the premium game of the emulator
draft/            the records for `npm run drafts`: every page of every app, without Firebase
functions/        the Cloud Functions, with their own package.json
firestore.rules   written by code from the schemas. Do not edit it
```

The HTML that `theme.css` styles is in [`packages/app/contract.txt`](../packages/app/contract.txt). Class names follow [css-naming.md](css-naming.md). Animations stop when the system asks for reduced motion.

## Data

Every app has its own Firestore database.

```
games/{gameId}                    { createdAt, schemaVersion }                made once by a browser
                                  { supporterUntil, locked }                  optional, Functions only
games/{gameId}/characters/{id}    { a summary, character, createdAt,          a browser makes, changes and deletes it
                                    updatedAt }
games/{gameId}/rolls/{id}         { characterId, characterName, label,        a browser only adds one
                                    detail, total, createdAt }
games/{gameId}/members/{uid}      { at }                                      Functions only
locks/{gameId}                    { salt, hash, failures, failedSince }       Functions only
unlocks/{keyId}                   { gameId }                                  Functions only
seats/{gameId}                    { held, ids }                               Functions only
```

"Functions only": no browser can write it. A browser reads the fields of `games/{gameId}`, and none of the other four.

- **Summary.** The fields beside `character` are a copy of what the card on the Game page shows. A list of characters never reads a whole sheet.
- **Saves.** A save sends only the fields that changed since the tab last read them. Two people can change different parts of one sheet. If they change the same field, the last save wins. A save waits on the device while there is no connection.
- **Rules.** `firestore.rules` checks each write: the names of the fields, the length of a text, the range of a number. It checks a list for its length only. Nobody can list the games, or delete a game or a roll.
- **Limits.** A sheet holds at most 30 top-level fields. The rules do not limit the number of rolls in a game.

`firestore.rules` comes from the schemas in `src/model/` (`packages/firebase/rules.ts`). After a change of a schema, run the command below in the directory of the app, and read the diff:

```bash
npx vitest run src/firestore.rules.test.ts -u
```

A new field takes two releases, because an open tab keeps the old build for a while. In release 1 the field is `.optional()` in the schema. Release 2 uses it. To remove a field also takes two: first the app stops writing it, then the schema loses it.

## Premium

Premium is for one game and everyone in it. It turns on:

- the backup of the game
- the "Print / PDF" button. The Print menu of the browser works without premium.
- the whole roll log. A free game shows the newest 50 rolls.
- more than 5 characters
- a password for the game
- the Discord bot and the posts to a channel, in an app that has them

`VITE_SUPPORTER` is set in `.env.production` and `.env.emulator`. A build without it sells no premium, and everything in the list is free. The exception is the password, which needs a premium game.

**Code.** A player buys a subscription at Polar, the payment service, and gets a code by email. The player types it in the Premium section of the Game page.

- One code is for one game. `unlocks/{keyId}` ties them. `keyId` is the ID of the code at Polar, and it stays the same if the player makes a new code there.
- Premium lasts one day at a time (`supporterUntil`, in milliseconds). When the day is over, the page calls `supporterRefresh`, which asks Polar and adds a day while the subscription is active.
- "Revoke" needs the code again. It frees the code for another game. The subscription continues.
- The owner code (the secret `OWNER_CODE`) turns premium on in any number of games, without a subscription. A new owner code ends premium for every game on the old one, at its next refresh.

**Five characters.** The rules enforce the limit. They cannot count documents, so two Functions (`characterMade`, `characterGone`) write the number to `seats/{gameId}`. The count comes a moment late, so one more character can pass. A game with more than 5 keeps them. The rules let a character that was just deleted come back.

**Backup.** The file holds every character and the roll log. A character from a file is added to the game. One that the game already has is skipped. A backup from another game gets new IDs. The roll log is not restored. The backup and the whole roll log are checked in the browser only (issue #297).

## Password

A game with a password (`locked`) opens only for a browser that gave the password. Such a browser has an anonymous sign-in (a sign-in with no account) and a document in `members`.

- `gameLock` sets, changes or removes the password. A new password sends everyone else out.
- `gameUnlock` lets a browser in. Ten wrong passwords in 15 minutes stop the tries on the game until the 15 minutes end.
- `gameLockReset` sets a new password when the old one is forgotten. It needs the code that holds the premium of the game.
- When premium ends, the password goes away and the game opens again.
- `locks/{gameId}` holds a hash of the password (a one-way scramble), never the password.

## Discord

For an app with `discordBot` in its `functions/`. The README of the app has its commands. The shared code is in `packages/discord-bot`.

- `link` ties a Discord server to a game. A person needs _Manage Channels_ for it. A game with a password needs `password:`, and the bot answers in private. After a change of the password, link again.
- `claim` picks the character that you play. To take or release the character of another person needs _Manage Channels_.
- What the bot rolls goes into the roll log, and an open sheet shows the change.
- The Discord section of the Game page connects a webhook (an address that posts to one channel). Then every roll posts there. The bot also gives the player a private copy.

```
gameSecrets/{gameId}              { webhookUrl, webhookName, updatedAt }      Functions only
discordGuilds/{guildId}           { gameId, linkedBy, linkedAt, pass }        Functions only
discordClaims/{gameId}_{userId}   { gameId, userId, characterId, claimedAt }  Functions only
```

`DISCORD_PUBLIC_KEY` is in `functions/.env.<project>`. It is public, so it is committed. The first setup is in [firebase-project.md](firebase-project.md#6d-discord-bot-apps-with-discordbot). After a change of a command, and once the deploy is live, register the commands again:

```bash
npm --prefix apps/<app>/functions run discord:register
```

## Functions

Every Function runs in `us-east1`, except where the table or the README of the app says so. A Function that Firestore starts runs in `us-central1`, beside the database (`nam5`).

| Function                                                   | Does                                                                                          |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `budgetKillSwitch`                                         | Turns billing off at the $5 budget                                                            |
| `supporterActivate`, `supporterRevoke`, `supporterRefresh` | Turn premium on, off, and on for one more day                                                 |
| `gameLock`, `gameUnlock`, `gameLockReset`                  | The password of a game                                                                        |
| `characterMade`, `characterGone`                           | Count the characters of a game (`us-central1`)                                                |
| `discordWebhook`                                           | Connects and disconnects the channel, for the Discord section                                 |
| `rollToDiscord`                                            | Posts each new roll to the channel (`us-central1`)                                            |
| `discordBot`                                               | Answers the commands of Discord                                                               |
| `keepBotWarm`                                              | Calls `discordBot` every 5 minutes, because Discord waits only 3 seconds for the first answer |

## Deploy

A push to `main` runs `.github/workflows/deploy-<app>.yml` when the app, a package or a root file such as the lockfile changed. You can also run it by hand from the Actions tab. It calls [deploy-firebase.yml](../.github/workflows/deploy-firebase.yml), which has four steps:

1. The build.
2. `firestore.rules`. They go out before the build that needs them, and they accept the writes of the old build too.
3. The Functions, only if `functions/` or a file that they bundle changed. A run by hand always deploys them. A Function that is gone from the code stops the deploy. Delete it by hand with `firebase functions:delete`.
4. Hosting.

An open tab of an old build can ask for a file that is gone. The app then reloads once. If the file is still missing, it shows the error.

- **GitHub secrets.** `<PREFIX>_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_MESSAGING_SENDER_ID` and `_APP_ID`, then `<PREFIX>_APPCHECK_SITE_KEY` and `FIREBASE_SERVICE_ACCOUNT_<PROJECT>`. The README of the app gives the prefix and the project.
- **Firebase secrets.** `POLAR_TOKEN` and `OWNER_CODE`. The deploy of the Functions fails without them ([step 6b](firebase-project.md#6b-premium-apps-with-the-supporter-functions)).
- **Setup.** The first setup of a project, and the state of each app, are in [firebase-project.md](firebase-project.md).
- **Pinned versions.** `firebase-tools` and the hosting action have a fixed version in the workflow. Update them by hand. Dependabot updates the other actions.

If a site is shut off because it went over the budget, follow [budget-shutoff.md](budget-shutoff.md).
