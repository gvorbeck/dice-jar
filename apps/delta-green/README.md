# YOURCODENA.ME

A character creator for Delta Green. It's running at [yourcodena.me](https://yourcodena.me/).

It follows the Agent's Handbook in order: statistics, profession and skills, bonds, details, then a review page where you get the finished sheet. After that you can keep playing from it. A Handler can make a game and everyone's Agents and rolls end up in the same place. There are no accounts.

Rules MCP server: `delta-green-rules`.

## What's in it

- Character creation in five steps, same order as the book.
- Shared games. You get an ID like `kestrel-lantern-7f3k` and send the link to people. Anyone with the link can read and write the game. It's unlisted, not secret, so don't put anything in there you'd mind losing.
- A live sheet for play: HP, WP, SAN, Breaking Point, bonds, exhaustion, adaptation to violence and helplessness, temporary and permanent stat loss, disorders, and the skills you failed this session so they can improve afterward.
- A roll log per game: percentile tests with penalties and outcome, plus dice rolls and HP/SAN lost from Discord. You can't edit or delete entries.
- A live sheet left open picks up changes saved elsewhere (Discord, another device) without overwriting your own.
- Discord: post a game's rolls to a channel through a webhook, and play from Discord with the `/dg` bot (tests, dice, damage, SAN loss with Bond projection, sheet). See [Discord bot](#discord-bot).
- Game backup: download a game's Agents (sheets and live play) and roll log as one file. A game page can add Agents back from a backup, from one exported Agent or Green Agent file, or from a standalone sheet link. The roll log is saved in the file but not restored.
- A SAN loss the Discord bot is holding for a player's projection choice shows on that Agent's live sheet and in the Handler's Sanity box.
- A read-only connector gives an AI assistant a game's current sheets. See [Connector](#connector).
- Standalone sheets that live entirely in the URL hash (`/#sheet=...`). Nothing is stored on a server. If you lose the link you lose the Agent.
- A plain-text sheet, 30 columns wide, for pasting into chat. Also a print stylesheet.
- The home page remembers the last five games you opened in this browser.

## Routes

| Path                    |                                     |
| ----------------------- | ----------------------------------- |
| `/`                     | Open a game by ID or make a new one |
| `/#sheet=...`           | Standalone sheet stored in the hash |
| `/g/:gameId`            | A game's Agents and roll log        |
| `/g/:gameId/a/:agentId` | One Agent, editor and live sheet    |

Anything else redirects to `/`.

## Stack

React 19, TypeScript, Vite, React Router, React Aria Components, Zod, Firebase (Firestore, Hosting, Functions, optional App Check). Tests are Vitest and Playwright. Lint is ESLint with jsx-a11y.

## Running locally

Use Node 24 (see `.nvmrc`). Install once, at the repo root:

```bash
npm install
```

To try the app with no Firebase project, run it against the local emulator. It needs Java 21 and no `.env`, and the data is gone when you stop it:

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
| `npm run test:rules` | `firestore.rules` against the emulator (needs Java 21)                  |
| `npm run test:e2e`   | Click-through tests and the accessibility scan (needs Java 21)          |

## Where things are

```
src/
  pages/    Home, Game, Agent, Shared (each loaded separately)
  steps/    the five creation steps
  rules/    test outcomes, and rules data (stats, professions, skills, codenames)
  model/    Zod schemas for the character and live sheet, roll actions, the text sheet
  lib/      Firestore, game IDs, saved Agent, storage, titles
  ui/       window chrome, menu bar, panels, legal text
  styles/   tokens, app, print
  Editor.tsx  LiveSheet.tsx  GmScreen.tsx  DiscordPanel.tsx  DiceRoller.tsx  ...
firestore.rules
functions/  Cloud Functions: the budget kill switch, the Discord bot and the connector
docs/       plans in progress
```

## Data

Firestore, no auth. Knowing a game's ID is the only thing that gets you into it.

```
games/{gameId}                    { createdAt, schemaVersion }                      never changes
games/{gameId}/agents/{agentId}   { name, codename, profession, character, live,    create and update
                                    createdAt, updatedAt }
games/{gameId}/rolls/{rollId}     { agentId, agentName, label, chance, penalty,     create only
                                    roll, outcome, createdAt }
games/{gameId}/pendingSan/{agentId}  { amount, kind, createdAt }                    Functions write, anyone reads
```

The rules don't let anyone list games or delete a game or a roll. Anyone with the link can delete an Agent, and that can't be undone. Cleanup has to be done by hand with admin access. Every write is checked against an allowed set of keys, string lengths, and number ranges, so a roll can't come in as 147.

The rules can't count documents, so there's no cap on Agents or rolls per game. App Check is the only thing that helps with that.

If you add a field to a document you have to add it to that document's `hasOnly` list in `firestore.rules`. If you don't, the writes get rejected in production. `src/lib/agents.test.ts` catches this: it records what the app writes and fails when a field isn't in the rules' list, or a sheet goes past the rules' 30-key cap.

When an Agent saves, it only sends the fields that changed since that tab last read or wrote them. Two people editing different parts of one sheet won't overwrite each other. If they edit the same field, whoever saves last wins.

These collections are Functions-only, and the rules deny browsers entirely:

- `gameSecrets/{gameId}`: the game's webhook URL.
- `discordGuilds/{guildId}`: which game a Discord server plays (`/dg link`).
- `discordPending/{agentId}`: a SAN loss held while its player decides whether to project it onto a Bond. The bot keeps a copy of just its amount and kind in `games/{gameId}/pendingSan/{agentId}` for the site to show, and clears both together.
- `discordClaims/{gameId}_{userId}`: which Agent a Discord user plays.

## Discord bot

`/dg` plays an Agent from Discord. Everything it rolls lands in the game's roll log and, with a webhook connected on the game page, posts in that channel. The player gets a private copy where they typed. Code: `functions/src/bot.ts` (commands and buttons), `dg.ts` (rules, reusing `src/rules` and `src/model`), `discord.ts` (message text), `commands.ts` (what's registered).

| Command                                            | Does                                                                                                                                                                             |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/dg link game:` / `/dg unlink`                    | Links this Discord server to a game. Needs _Manage Channels_.                                                                                                                    |
| `/dg claim agent:` / `/dg unclaim [agent:]`        | Pick the Agent you play. Taking or releasing someone else's needs _Manage Channels_.                                                                                             |
| `/dg roll test: [modifier:]` (short `/dg r t: m:`) | A stat, Luck, SAN or skill with the live sheet's math; a failed skill is ticked for improvement. `test:2D6+1` rolls plain dice (damage you deal); `test:45` rolls d% against 45. |
| `/dg damage dice:` (short `/dg d d:`)              | Your Agent loses HP (dice or a number), with stunned, unconscious and dead noted (p. 55).                                                                                        |
| `/dg san loss: kind:`                              | SAN test and loss with the live sheet's rules: `0/1D6` tests, `1D6` doesn't. When projecting onto a Bond could help, the player chooses privately first (p. 74).                 |
| `/dg sheet`                                        | HP, WP, SAN and BP, only to you.                                                                                                                                                 |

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

## Connector

The connector is an MCP server (Model Context Protocol, the way an AI assistant calls outside tools). It has one tool, `get_agents`, which takes a game ID and reads that game's current sheets. It cannot write. Code: `functions/src/connector.ts`.

To use it, add a custom connector in Claude with the URL `https://us-central1-codename-dg.cloudfunctions.net/agentsMcp`. Then give Claude your game ID.

As on the site, anyone with a game's ID can read it. The connector has no App Check, so it limits use in other ways:

- It answers only the [addresses Claude's connectors call from](https://platform.claude.com/docs/en/api/ip-addresses). Other callers get a 403, and the address goes in the log.
- It takes 30 tool calls a minute, for everyone together.
- It runs on one instance at most.
- It reads a game at most once in 30 seconds, and at most 30 Agents.

## Deploying

Pushing to `main` runs [deploy-delta-green.yml](../../.github/workflows/deploy-delta-green.yml), which calls the shared [deploy-firebase.yml](../../.github/workflows/deploy-firebase.yml): build, deploy Firestore rules, deploy Functions (only when `functions/` or a `src/` file the bot bundles changed), deploy Hosting to the `codename-dg` project. A manual run of the workflow always deploys Functions. Functions deploy before Hosting, so a new build never calls a Function that isn't live yet. The deploy runs without `--force`: a Function deleted from the code fails the deploy instead of being removed. Delete it by hand with `firebase functions:delete`.

Rules go out before the new build, and tabs that are already open keep running the old build for a while. So the rules have to accept writes from both builds at once. Adding a field takes two releases (allow it, then use it), and removing one also takes two (stop writing it, then stop allowing it). After a deploy, an old tab may ask for a file that no longer exists. The app reloads once. If it fails again within a few seconds, it shows the error instead of reloading forever.

The workflow needs these repository secrets: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_APPCHECK_SITE_KEY` and `FIREBASE_SERVICE_ACCOUNT_CODENAME_DG`. The service account's roles are in [docs/firebase-project.md](../../docs/firebase-project.md). The bot needs two more: Cloud Datastore Index Admin, so the CLI can look up the database's location for Firestore triggers without being able to read game data, and Cloud Scheduler Admin, for `keepBotWarm` (the Cloud Scheduler API must be enabled once in the Cloud console). If a deploy fails with a permission error, the error names the missing permission. Add the matching role in Cloud console → IAM.

Firestore triggers have to run in `us-central1`, because the database is in `nam5`.

| Function           | Region      | Does                                                                                                                                                                       |
| ------------------ | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `budgetKillSwitch` | us-east1    | Turns billing off at the $5 budget                                                                                                                                         |
| `discordWebhook`   | us-central1 | Game page Discord panel: connect, disconnect, status                                                                                                                       |
| `rollToDiscord`    | us-central1 | Posts each new roll-log entry (d% tests, `/dg roll` dice, `/dg damage` and `/dg san` losses) to the game's Discord webhook, unless the bot already answered in the channel |
| `discordBot`       | us-central1 | Discord's Interactions Endpoint for `/dg` (link, claim, roll, damage, san, sheet) and its buttons                                                                          |
| `agentsMcp`        | us-central1 | The read-only [connector](#connector) for a game's sheets                                                                                                                  |
| `keepBotWarm`      | us-central1 | Pings `discordBot` every 5 minutes so a cold start doesn't blow Discord's 3-second limit                                                                                   |

If the site is shut off for going over budget, follow [docs/budget-shutoff.md](../../docs/budget-shutoff.md).

## Legal

Published by arrangement with the Delta Green Partnership. The intellectual property known as Delta Green is a trademark and copyright owned by the Delta Green Partnership, who has licensed its use here. The contents of this document are © [J. Garrett Vorbeck](https://iamgarrett.com), excepting those elements that are components of the Delta Green intellectual property.
