# Flatline

Flatline is a character creator and crew tracker for Mothership 1st Edition, styled as a ship's terminal with a heart monitor. It runs at [flatline.dicejar.games](https://flatline.dicejar.games/). The app is `apps/mothership`, named for the game.

It follows the Player's Survival Guide in order: stats and saves, class, skills, loadout, then a name. After that you keep playing from the sheet. The app calls a game a crew.

The pages, the scripts, the data, premium and the deploy work the same in every game app: see [the game app guide](../../docs/game-app.md). This file has only what is different here.

Rules MCP server: `mothership-rules`. Every rule in `src/rules` cites its page.

## What's in it

- Character creation in five steps, same order as the book. Roll stats, saves, Health, the loadout, a trinket, a patch and credits; choose the class and skills.
- A sheet for play: Stress with a dial (MIN in the terminal sets Minimum Stress), stats and saves to roll under, Health and Wounds (INJURY in the terminal rolls the Wound table and keeps the result), the Trauma Response, the kit with weapons and stimpaks (ADD and DROP in the terminal change it), the skill tree, notes, conditions and High Score.
- A terminal on the sheet. Type `roll fear`, `panic`, `rest`, `stress +1`, `hp -3`, `credits -100`, `wound +1` or `damage rifle`, or open COMMANDS for the list. A failed Panic Check rolls the Panic table and applies the row's Stress, Minimum Stress and Condition to the sheet. A `+` or `-` at the end of a check, a Panic Check, a Rest Save or a damage roll gives Advantage or Disadvantage: the terminal rolls twice and keeps the better or worse result. The buttons on the sheet run the same actions. The Warden rolls the Death Save in secret (PSG p. 29.2), so the log only says when one is due.
- Ships, from the Shipbreaker's Toolkit. Add one to the crew from a book stat block or as a blank manifest for a ship of your own. The manifest page keeps every field of the Ship Manifest: Jump and Class (written as J1C-II), Thrusters, Battle and Systems to roll under, Hull and Megadamage, weapons on hardpoints, upgrades, fuel, crew, oxygen, cargo, small craft and repairs. TAKE HIT applies a hit to the Hull and the Megadamage table and, once life support goes offline, rolls the oxygen left. An upgrade from the book changes the manifest when you install it and changes it back when you remove it. ROLL STARTING REPAIRS rolls the 1d5+1 maintenance issues a newly acquired ship starts with. Ship checks and hits go into the crew's log.
- A terminal on the page of a ship too. Type `roll battle +`, `hit 3`, `mdmg +1`, `hull -1`, `fuel -1`, `crew +2`, `o2 -10` or `add 40 crates of ore`, or open COMMANDS for the list. With an Emergency fuel leak, `fuel -1` spends 1 more (Shipbreaker's Toolkit p. 35).
- On a phone, the sheet splits into tabs: SHEET, SKILLS, KIT and LOG. The ship page shows links to its panels.

## Routes

| Path                   |                     |
| ---------------------- | ------------------- |
| `/g/:gameId/s/:shipId` | One ship's manifest |

## Where things are

```
src/
  ship.tsx  the sections of a ship
  custom/   the moving background with its pause button, the heart monitor, the Stress dial, the sensor scope, the terminal, the kit tiles, the skill tree and the monitors of the crew page
  rules/    index.ts for characters, ships.ts for ships
  lib/      the terminal commands, what a button or a command does (actions.ts), the colors of a log line, the canvas, the pause of the background and the vitals
```

The look is a ship's terminal: green on black, pixel headings, bracketed panels and a scrolling star field you can pause. The heart monitor beats faster with Stress and goes flat at a Death Save. An Android shows a wave read in Hz instead, which runs faster and rougher with Stress. A ship has a sensor scope beside its name: the sweep pings while the transponder is on, gathers static with each point of Megadamage, stutters at Navigation offline, stops on emergency power at Dead in the water, and calls ABANDON SHIP! at 09. It shows no contacts, because the manifest keeps none.

## Data

The summary of a character is `name`, `className`, `health`, `healthMax`, `stress`, `wounds` and `woundsMax`.

```
games/{gameId}/ships/{id}  { name, type, jump, shipClass, megadamage, ship, createdAt, updatedAt }
```

A ship works as a character does: the first five fields are its summary, and `ship` is the manifest (`src/model/ship.ts`). Anyone with the link can delete it. A roll of a ship keeps the ID and the name of the ship in `characterId` and `characterName`. The limit of a free game does not count ships, and the backup does not hold them.

## Deploying

[deploy-mothership.yml](../../.github/workflows/deploy-mothership.yml) deploys to the Firebase project `flatline-cac94`. The prefix of its GitHub secrets is `MOTHERSHIP`, and the service account is `FIREBASE_SERVICE_ACCOUNT_FLATLINE_CAC94`.

## Legal

Mothership is by Tuesday Knight Games. This app is an independent production of J. Garrett Vorbeck and is not affiliated with Tuesday Knight Games. The code is MIT, from the root `LICENSE`; the game's content (its rules, the class, skill and table data in `src/rules/data`, names and trademarks) stays with its owners. See [NOTICE](NOTICE).
