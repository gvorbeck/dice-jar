# YOURCODENA.ME

A character creator for Delta Green. It's running at [yourcodena.me](https://yourcodena.me/).

It follows the Agent's Handbook in order: statistics, profession and skills, bonds, details, then a review page where you get the finished sheet. After that you can keep playing from it. A Handler can make a game and everyone's Agents and rolls end up in the same place. There are no accounts.

Rules MCP server: `delta-green-rules`.

## What's in it

- Character creation in five steps, same order as the book.
- Shared games. You get an ID like `kestrel-lantern-7f3k` and send the link to people. Anyone with the link can read and write the game, unless it has a password. The link is unlisted, not secret, so don't put anything in there you'd mind losing.
- A game password. Only browsers that typed it can see or change the game. See [Data](#data).
- A live sheet for play: HP, WP, SAN, Breaking Point, bonds, exhaustion, adaptation to violence and helplessness, temporary and permanent stat loss, disorders, and the skills you failed this session so they can improve afterward.
- A roll log per game: percentile tests with penalties and outcome, plus dice rolls and HP/SAN lost from Discord. You can't edit or delete entries.
- A live sheet left open picks up changes saved elsewhere (Discord, another device) without overwriting your own.
- Undo on the live sheet, one step at a time. A change saved elsewhere clears the steps, so an undo never takes back a hit from Discord.
- Discord: post a game's rolls to a channel through a webhook, and play from Discord with the `/dg` bot (tests, dice, damage, SAN loss with Bond projection, sheet). See [Discord bot](#discord-bot).
- Game backup: download a game's Agents (sheets and live play) and roll log as one file, in the format every app shares (`exportGame` in `@dice-jar/firebase`). A game page can add Agents back from a backup, from one exported Agent or Green Agent file, or from an old sheet link. An Agent the game already has, by its ID, is not added again. A backup of another game adds its Agents with new IDs, because the Discord bot keys a held SAN loss by Agent ID alone. The roll log is saved in the file but not restored.
- A SAN loss the Discord bot is holding for a player's projection choice shows on that Agent's live sheet and in the Handler's Sanity box.
- Old sheet links (`/#sheet=...`), which held a whole Agent in the address, still open. The page shows whose sheet it is and puts it into a new game.
- A plain-text sheet, 30 columns wide, for pasting into chat. Also a print stylesheet.
- The home page remembers the last five games you opened in this browser.

## Routes

| Path                    |                                                  |
| ----------------------- | ------------------------------------------------ |
| `/`                     | Open a game by ID or make a new one              |
| `/#sheet=...`           | An old sheet link, forwards to `/sheet`          |
| `/sheet#sheet=...`      | The sheet of an old link, to put into a new game |
| `/g/:gameId`            | A game's Agents and roll log                     |
| `/g/:gameId/c/:agentId` | One Agent, editor and live sheet                 |
| `/g/:gameId/a/:agentId` | Old address, forwards to `/c/`                   |

Anything else redirects to `/`.

## Stack

React 19, TypeScript, Vite, React Router, React Aria Components, Zod, Firebase (Firestore, Hosting, Functions, optional App Check). Tests are Vitest and Playwright. Lint is ESLint with jsx-a11y.

## Running locally

Use Node 24 (see `.nvmrc`). Install once, at the repo root:

```bash
npm install
```

To try the app with no Firebase project, run it against the local emulator. It needs Java 25 and no `.env`, and the data is gone when you stop it:

```bash
npm run dg:local
```

To use the real Firebase project, copy `.env.example` to `.env` and put the project's values in it:

```bash
cp apps/delta-green/.env.example apps/delta-green/.env
```

```bash
npm run dg
```

`VITE_APPCHECK_SITE_KEY` is optional. App Check makes Firestore refuse requests that don't come from the real site. It is enforced in production here, so the dev server needs a debug token to use production data: see [App Check](../../docs/firebase-project.md#6-app-check) in the Firebase project setup.

Other scripts (run with `-w apps/delta-green`):

|                      |                                                                         |
| -------------------- | ----------------------------------------------------------------------- |
| `npm run build`      | Typecheck, then build to `dist/`                                        |
| `npm run preview`    | Serve the build                                                         |
| `npm test`           | Run the tests once                                                      |
| `npm run check`      | Lint, typecheck, unused code (knip), unit tests with the coverage floor |
| `npm run test:rules` | `firestore.rules` against the emulator (needs Java 25)                  |
| `npm run test:e2e`   | Click-through tests and the accessibility scan (needs Java 25)          |

## Where things are

```
src/
  main.tsx  the stylesheet and the start of the app. Every page comes from packages/app
  game.ts   the names and keys of the app, and its record: the path, the collection and the card of an Agent
  agent.tsx  the sections of the live sheet
  creator.tsx  the sections of the five creation steps
  tests.ts  table.ts  a d% test of the sheet, and what lasts until the next one: a fumble, distraction, the typed SAN loss
  panels.tsx  the parts of the game page that only this app has: end of session, Handler boxes, GM screen, Discord, a sheet link
  custom/   the art of the home page, the credits of the footer, the skill picker, the page of an old sheet link, and the components of the panels
  rules/    test outcomes, and rules data (stats, professions, skills, codenames)
  model/    Zod schemas for the character and live sheet, roll actions, the text sheet
  lib/      Firestore, the older roll log, the Agent in a file, the last step of the creator
  theme.css the look: tokens, controls, pages, print. The HTML it styles is in packages/app/contract.txt
firestore.rules
functions/  Cloud Functions: the budget kill switch and the Discord bot
docs/       plans in progress
```

## Data

Firestore, no accounts. Knowing a game's ID gets you into it, unless the game has a password.

```
games/{gameId}                    { createdAt, schemaVersion, locked }              browsers never change it
games/{gameId}/agents/{agentId}   { name, codename, profession, character, live,    create and update
                                    createdAt, updatedAt }
games/{gameId}/rolls/{rollId}     { agentId, agentName, label, chance, penalty,     create only
                                    roll, outcome, createdAt }
games/{gameId}/pendingSan/{agentId}  { amount, kind, createdAt }                    Functions write, anyone who can enter reads
locks/{gameId}                    { salt, hash, failures, failedSince }             Functions only
games/{gameId}/members/{uid}      a browser that gave the password                  Functions only
```

A game can carry a password (`locked`). The game page's Password part sets, changes or removes it (the shared `GameLockSection`), and a refused read shows the shared `LockedGame` in place of the page. `src/lib/firebase.ts` starts Firebase Auth at load, so a browser that gave the password stays in (anonymous sign-in, no account). Any game may have a password (`freePassword` in `src/game.ts`), because Delta Green has no premium. A forgotten password is reset only with the owner code. Ten wrong passwords in 15 minutes stop the tries on that game until the 15 minutes end. The Functions skip the rules, so `discordWebhook` and the bot ask for membership or the password themselves. The emulator scripts start no Functions emulator, so the password buttons fail locally.

An Agent's past experiences (Agent's Handbook p. 38) are `character.veteran`, the first, and `character.moreVeterans`, the rest. The second field is apart from the first so that a tab on an older build still reads the Agent.

The rules don't let anyone list games or delete a game or a roll. Anyone with the link can delete an Agent, and that can't be undone. An Agent left within the app before anything was chosen or written is deleted, so the game doesn't fill with empty cards. The delete checks the stored Agent is still blank, so one that another tab has filled in since is kept. Other cleanup has to be done by hand with admin access. Every write is checked against an allowed set of keys, string lengths, and number ranges, so a roll can't come in as 147.

The rules can't count documents, so there's no cap on Agents or rolls per game. App Check is the only thing that helps with that.

`firestore.rules` is written from the schemas in `src/model/`, so do not edit it. After a change of a schema, run `npx vitest run src/firestore.rules.test.ts -u` and read the diff of the rules. A new field is `.optional()` in the schema for one release, and the next release uses it. `src/lib/agents.test.ts` records what the app writes, and fails when a field isn't in the rules or a sheet goes past 30 keys.

When an Agent saves, it only sends the fields that changed since that tab last read or wrote them. Two people editing different parts of one sheet won't overwrite each other. If they edit the same field, whoever saves last wins.

These collections are Functions-only, and the rules deny browsers entirely:

- `gameSecrets/{gameId}`: the game's webhook URL. The panel (`packages/app/DiscordWebhook.tsx`) and the posts (`packages/discord-bot`) are shared with the other apps.
- `discordGuilds/{guildId}`: which game a Discord server plays (`/dg link`), and `pass`, the salt of the password it linked with.
- `discordPending/{agentId}`: a SAN loss held while its player decides whether to project it onto a Bond. The bot keeps a copy of just its amount and kind in `games/{gameId}/pendingSan/{agentId}` for the site to show, and clears both together.
- `discordClaims/{gameId}_{userId}`: which Agent a Discord user plays.

## Discord bot

`/dg` plays an Agent from Discord. Everything it rolls lands in the game's roll log and, with a webhook connected on the game page, posts in that channel. The player gets a private copy where they typed. Code: `functions/src/bot.ts` (commands and buttons), `dg.ts` (rules, reusing `src/rules` and `src/model`), `discord.ts` (message text), `commands.ts` (what's registered). Linking, passwords and claims are shared with the other apps' bots (`packages/discord-bot`).

| Command                                            | Does                                                                                                                                                                             |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/dg link game: [password:]` / `/dg unlink`        | Links this Discord server to a game. Needs _Manage Channels_.                                                                                                                    |
| `/dg claim agent:` / `/dg unclaim [agent:]`        | Pick the Agent you play. Taking or releasing someone else's needs _Manage Channels_.                                                                                             |
| `/dg roll test: [modifier:]` (short `/dg r t: m:`) | A stat, Luck, SAN or skill with the live sheet's math; a failed skill is ticked for improvement. `test:2D6+1` rolls plain dice (damage you deal); `test:45` rolls d% against 45. |
| `/dg damage dice:` (short `/dg d d:`)              | Your Agent loses HP (dice or a number), with stunned, unconscious and dead noted (p. 55).                                                                                        |
| `/dg san loss: kind:`                              | SAN test and loss with the live sheet's rules: `0/1D6` tests, `1D6` doesn't. When projecting onto a Bond could help, the player chooses privately first (p. 74).                 |
| `/dg sheet`                                        | HP, WP, SAN and BP, only to you.                                                                                                                                                 |

A game with a password needs `password:` at `/dg link`. A server that linked before the game had one, or before the password changed, must link again. The bot answers a link command with a password privately, so the channel does not see the password.

HP and SAN loss share one transaction (`commitLoss`): it writes only the sheet fields that changed and logs the entry. A SAN loss waiting on a projection choice sits in `discordPending/{agentId}` until the player, whoever claims that Agent now, or anyone with _Manage Channels_ settles it.

The Functions build bundles `src/rules`, `src/model` and `src/lib` with esbuild, so `/dg roll` uses the live sheet's own math. The catch: the bot keeps the copy it was deployed with. The deploy workflow redeploys Functions whenever any of those files change, so Discord keeps up with the site.

`DISCORD_PUBLIC_KEY` is asked for on the first deploy and saved in `functions/.env.codename-dg`. It's a public key, so it's safe to commit. To register or update the `/dg` commands, run this and paste the Application ID and bot token when asked. Run it again after you change a command's name, options or description, once the deploy is live:

```bash
npm --prefix apps/delta-green/functions run discord:register
```

To see how roll messages look without the app, run this and paste a webhook URL when it asks:

```bash
npm --prefix apps/delta-green/functions run webhook:test
```

## Deploying

Pushing to `main` runs [deploy-delta-green.yml](../../.github/workflows/deploy-delta-green.yml), which calls the shared [deploy-firebase.yml](../../.github/workflows/deploy-firebase.yml): build, deploy Firestore rules, deploy Functions (only when `functions/` or a `src/` file the bot bundles changed), deploy Hosting to the `codename-dg` project. A manual run of the workflow always deploys Functions. Functions deploy before Hosting, so a new build never calls a Function that isn't live yet. The deploy runs without `--force`: a Function deleted from the code fails the deploy instead of being removed. Delete it by hand with `firebase functions:delete`.

Rules go out before the new build, and tabs that are already open keep running the old build for a while. So the rules have to accept writes from both builds at once. Adding a field takes two releases (allow it, then use it), and removing one also takes two (stop writing it, then stop allowing it). After a deploy, an old tab may ask for a file that no longer exists. The app reloads once. If it fails again within a few seconds, it shows the error instead of reloading forever.

The workflow needs these repository secrets: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_APPCHECK_SITE_KEY` and `FIREBASE_SERVICE_ACCOUNT_CODENAME_DG`. The service account's roles are in [docs/firebase-project.md](../../docs/firebase-project.md). The bot needs two more: Cloud Datastore Index Admin, so the CLI can look up the database's location for Firestore triggers without being able to read game data, and Cloud Scheduler Admin, for `keepBotWarm` (the Cloud Scheduler API must be enabled once in the Cloud console). If a deploy fails with a permission error, the error names the missing permission. Add the matching role in Cloud console → IAM.

The password Functions need the Firebase secret `OWNER_CODE` (step 6b of [docs/firebase-project.md](../../docs/firebase-project.md), the owner code only) and Anonymous sign-in (step 6c).

Firestore triggers have to run in `us-central1`, because the database is in `nam5`.

| Function           | Region      | Does                                                                                                                                                                       |
| ------------------ | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `budgetKillSwitch` | us-east1    | Turns billing off at the $5 budget                                                                                                                                         |
| `discordWebhook`   | us-central1 | Game page Discord panel: connect, disconnect, status                                                                                                                       |
| `rollToDiscord`    | us-central1 | Posts each new roll-log entry (d% tests, `/dg roll` dice, `/dg damage` and `/dg san` losses) to the game's Discord webhook, unless the bot already answered in the channel |
| `discordBot`       | us-central1 | Discord's Interactions Endpoint for `/dg` (link, claim, roll, damage, san, sheet) and its buttons                                                                          |
| `gameLock`         | us-east1    | Sets, changes or removes a game's password                                                                                                                                 |
| `gameUnlock`       | us-east1    | Lets a browser into a locked game with its password                                                                                                                        |
| `gameLockReset`    | us-east1    | Sets a new password with the owner code                                                                                                                                    |
| `keepBotWarm`      | us-central1 | Pings `discordBot` every 5 minutes so a cold start doesn't blow Discord's 3-second limit                                                                                   |

If the site is shut off for going over budget, follow [docs/budget-shutoff.md](../../docs/budget-shutoff.md).

## Legal

Published by arrangement with the Delta Green Partnership. The intellectual property known as Delta Green is a trademark and copyright owned by the Delta Green Partnership, who has licensed its use here. The contents of this document are © [J. Garrett Vorbeck](https://iamgarrett.com), excepting those elements that are components of the Delta Green intellectual property.
