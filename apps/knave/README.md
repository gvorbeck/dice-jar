# Glyph Quest

Glyph Quest is a character creator and party tracker for Knave 2nd Edition. It runs at [glyph.quest](https://glyph.quest/) and [knave.dicejar.games](https://knave.dicejar.games/). The app is `apps/knave`, named for the game.

It follows PC Creation in order: abilities and hit points, careers, gear, then a name and description. After that you keep playing from the sheet.

The pages, the scripts, the data, premium and the deploy work the same in every game app: see [the game app guide](../../docs/game-app.md). This file has only what is different here.

Rules MCP server: `knave-rules`. Every rule in `src/rules` cites its page.

## What's in it

- A creator with four steps, in the order of the book. Roll 3d6 for abilities, careers, coins and spell books, or choose.
- A sheet for play: HP, wounds and item slots (gear and coins fill slots, wounds fill them from the top), Armor Class, XP and level-ups, coins, gear, notes. Rest and safe-haven buttons.
- Checks, attacks and free dice (`2d6+1`).
- A Discord bot, `/gq`.

It has no GM screen and no descriptions of spells and items. The sheet shows the name and points at the book.

## Where things are

`src/rules/core.ts` holds the rules that the site and the bot share. `src/rules/results.ts` holds what a button does.

The look follows the book: one-ink pages, blackletter headings, small-caps labels, a black bar over each box. It has a dark scheme for screens only.

## Data

The summary of a character is `name`, `careers`, `level`, `hp` and `hpMax`. A roll of the bot has an empty `characterId` when the player has claimed no character.

The rules check a gear list for its length only: 60 items.

## Discord bot

`/gq` plays a character from Discord. It is part of premium. Each command first checks the premium of the game, and renews it if the day is over. If that takes more than 1.5 seconds, the command changes nothing and asks the player to try again. Code: `functions/src/bot.ts` (commands) and `commands.ts` (what is registered).

| Command                                                           | Does                                                                                     |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `/gq link game: [password:]` / `/gq unlink`                       | Links this Discord server to a game. Needs _Manage Channels_.                            |
| `/gq claim character:` / `/gq unclaim [character:]`               | Pick the character you play. Taking or releasing someone else's needs _Manage Channels_. |
| `/gq roll test: [difficulty:] [ac:] [advantage:]` (short `/gq r`) | A check, or an attack when `ac` is given (pp. 6-7, 20). `test:2d6+1` rolls plain dice.   |
| `/gq damage dice: [direct:]` (short `/gq d`)                      | Damage comes off HP, then fills wounds. Direct damage goes to wounds (p. 6).             |
| `/gq rest [safe:]`                                                | HP returns to its maximum. In a safe haven one wound heals (p. 6).                       |
| `/gq sheet`                                                       | HP, wounds, AC, abilities and slots, only to you.                                        |

## Deploying

[deploy-knave.yml](../../.github/workflows/deploy-knave.yml) deploys to the Firebase project `glyph-quest`. The prefix of its GitHub secrets is `KNAVE`, and the service account is `FIREBASE_SERVICE_ACCOUNT_GLYPH_QUEST`. Both domains are custom domains of its Hosting site.

## Legal

Knave is by Ben Milton, with art by Peter Mullen. Glyph Quest is an independent production of J. Garrett Vorbeck and is not affiliated with Questing Beast LLC. The contents of this directory are © [J. Garrett Vorbeck](https://iamgarrett.com), excepting the game's own content. See [NOTICE](NOTICE).
