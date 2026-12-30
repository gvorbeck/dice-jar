# YOURCODENA.ME

A character creator for Delta Green. It runs at [yourcodena.me](https://yourcodena.me/). The app is `apps/delta-green`, named for the game.

It follows the Agent's Handbook in order: statistics, profession and skills, bonds, details, then a review page where you get the finished sheet. After that you keep playing from it. The app calls a character an Agent.

The pages, the scripts, the data, premium and the deploy work the same in every game app: see [the game app guide](../../docs/game-app.md). This file has only what is different here.

Rules MCP server: `delta-green-rules`.

## What's in it

- A creator with five steps, in the order of the book.
- A live sheet for play: HP, WP, SAN, Breaking Point, bonds, exhaustion, adaptation to violence and helplessness, temporary and permanent stat loss, disorders, and the skills you failed this session so they can improve afterward.
- Percentile tests with penalties and outcome.
- For the Handler, on the Game page: the end of a session for every Agent, boxes with the state of the Agents, and a GM screen.
- A Discord bot, `/dg`.
- A SAN loss the Discord bot is holding for a player's projection choice shows on that Agent's live sheet and in the Handler's Sanity box.
- Old sheet links (`/#sheet=...`), which held a whole Agent in the address, still open. The page shows whose sheet it is and puts it into a new game.
- A plain-text sheet, 30 columns wide, to paste into a chat.

## Differences from the guide

- **No premium.** Every feature is free, and a game has no limit of characters. There are no `supporter*` Functions, no `unlocks` and no `seats`.
- **A password for any game** (`freePassword` in `src/game.ts`). Only the owner code resets a forgotten one.
- **More files.** The Game page also adds an Agent from one exported Agent, a Green Agent file or an old sheet link.

## Routes

| Path                    |                                                  |
| ----------------------- | ------------------------------------------------ |
| `/#sheet=...`           | An old sheet link, forwards to `/sheet`          |
| `/sheet#sheet=...`      | The sheet of an old link, to put into a new game |
| `/g/:gameId/a/:agentId` | Old address, forwards to `/c/`                   |

## Where things are

```
src/
  agent.tsx           the sections of the live sheet
  creator.tsx         the sections of the five creation steps
  tests.ts  table.ts  a d% test of the sheet, and what lasts until the next one: a fumble, distraction, the typed SAN loss
  panels.tsx          the parts of the game page that only this app has
  custom/             the skill picker, the page of an old sheet link, and the components of the panels
  model/              roll actions and the text sheet, beside the schemas
  lib/                the store of an Agent, the older roll log, the Agent in a file, the last step of the creator
docs/                 the plan of the Discord work
```

## Data

The data is older than the shared pages, so three parts differ:

```
games/{gameId}/agents/{agentId}      { name, codename, profession, character, live, createdAt, updatedAt }
games/{gameId}/rolls/{rollId}        { agentId, agentName, label, chance, penalty, roll, outcome, createdAt }
games/{gameId}/pendingSan/{agentId}  { amount, kind, createdAt }   a Function writes it, a browser reads it
discordPending/{agentId}             a SAN loss that waits for the player's choice   Functions only
```

`character` is what the creator makes, and `live` is the state in play.

An Agent's past experiences (Agent's Handbook p. 38) are `character.veteran`, the first, and `character.moreVeterans`, the rest. The second field is apart from the first so that a tab on an older build still reads the Agent.

`src/lib/agents.test.ts` records what the app writes. It fails when a field is not in the rules, or when a sheet goes past 30 fields.

## Discord bot

Code: `functions/src/bot.ts` (commands and buttons), `dg.ts` (rules, from `src/rules` and `src/model`), `discord.ts` (message text), `commands.ts` (what is registered).

| Command                                            | Does                                                                                                                                                                             |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/dg link game: [password:]` / `/dg unlink`        | Links this Discord server to a game. Needs _Manage Channels_.                                                                                                                    |
| `/dg claim agent:` / `/dg unclaim [agent:]`        | Pick the Agent you play. Taking or releasing someone else's needs _Manage Channels_.                                                                                             |
| `/dg roll test: [modifier:]` (short `/dg r t: m:`) | A stat, Luck, SAN or skill with the live sheet's math; a failed skill is ticked for improvement. `test:2D6+1` rolls plain dice (damage you deal); `test:45` rolls d% against 45. |
| `/dg damage dice:` (short `/dg d d:`)              | Your Agent loses HP (dice or a number), with stunned, unconscious and dead noted (p. 55).                                                                                        |
| `/dg san loss: kind:`                              | SAN test and loss with the live sheet's rules: `0/1D6` tests, `1D6` doesn't. When projecting onto a Bond could help, the player chooses privately first (p. 74).                 |
| `/dg sheet`                                        | HP, WP, SAN and BP, only to you.                                                                                                                                                 |

HP and SAN loss share one transaction (`commitLoss`): it writes only the sheet fields that changed and logs the entry. A SAN loss waiting on a projection choice sits in `discordPending/{agentId}` until the player, whoever claims that Agent now, or anyone with _Manage Channels_ settles it. The bot keeps a copy of just its amount and kind in `pendingSan` for the site to show, and clears both together.

The Functions build bundles `src/rules`, `src/model` and `src/lib` with esbuild, so `/dg roll` uses the live sheet's own math. The catch: the bot keeps the copy it was deployed with. The deploy workflow redeploys Functions whenever any of those files change, so Discord keeps up with the site.

To see how roll messages look without the app, run the command below, and paste a webhook URL when it asks:

```bash
npm --prefix apps/delta-green/functions run webhook:test
```

## Deploying

[deploy-delta-green.yml](../../.github/workflows/deploy-delta-green.yml) deploys to the Firebase project `codename-dg`. The prefix of its GitHub secrets is `VITE`, and the service account is `FIREBASE_SERVICE_ACCOUNT_CODENAME_DG`. The first six secrets start with `VITE_FIREBASE_`.

- App Check is enforced here, so the dev server needs a debug token to use the real data.
- The four Discord Functions run in `us-central1`.
- It needs the Firebase secret `OWNER_CODE`, and no `POLAR_TOKEN`.

## Legal

Published by arrangement with the Delta Green Partnership. The intellectual property known as Delta Green is a trademark and copyright owned by the Delta Green Partnership, who has licensed its use here. The contents of this document are © [J. Garrett Vorbeck](https://iamgarrett.com), excepting those elements that are components of the Delta Green intellectual property.
