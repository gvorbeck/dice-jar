# Corpseroll

Corpseroll is a character builder and party tracker for Mörk Borg. It runs at [corpseroll.dicejar.games](https://corpseroll.dicejar.games/). The app is `apps/mork-borg`, named for the game.

It rolls a character the way the book does (Barebones p. 21): a class if you like, abilities and hit points, equipment, weapon and armor, and a name if you wish. After that you keep playing from the sheet.

The pages, the scripts, the data, premium and the deploy work the same in every game app: see [the game app guide](../../docs/game-app.md). This file has only what is different here.

Rules MCP server: `mork-borg-rules`. Every rule in `src/rules` cites its book and page.

## What's in it

- Classless characters (4d6 drop lowest on two abilities) and twelve optional classes: the six in the Barebones Edition, four from Feretory (Cursed Skinwalker, Pale One, Dead God's Prophet, Forlorn Philosopher) and two from Heretic (Sacrilegious Songbird, Shedding Vicar). Each class rolls its own silver, Omens, HP die, ability adjustments, weapon and armor dice, starting scrolls and its own table (starting items, specialties, gifts, shapes).
- A sheet for play: HP with broken (and the broken table) and dead, rest, infection, Omens and how to regain them, daily Powers, armor type and tier, silver, carrying capacity, class rules, getting better, notes.
- Tests, melee and ranged attacks and defence against a DR that already counts armor, burden and class, with crits and fumbles; free dice (`2d6+1`).

It does not have: the optional tables (terrible traits, broken bodies, bad habits, troubling tales), class origin tables and naming tables (Pale One, Dead God's Prophet), Herbmaster decoctions, the shop, Feats (Heretic), a GM screen, a Discord bot. The sheet shows a class's table result by name and points at the book for the rest.

## Where things are

`src/rules/data/classes.ts` holds the classes, and `src/rules/data/tables.ts` the tables. `src/rules/results.ts` holds what a button does. `src/custom/TableRolls.tsx` shows the newest rolls of the game on the sheet.

The look is the Corpseroll design system: acid bile and pitch, blackletter titles over huge numerals, tilted cards. `src/theme.css` started from its files. For a new version of the design system, change `theme.css` by hand. Never copy the new files over it.

## Data

The summary of a character is `name`, `className`, `hp` and `hpMax`.

## Deploying

[deploy-mork-borg.yml](../../.github/workflows/deploy-mork-borg.yml) deploys to the Firebase project `corpseroll-4a4e4`. The prefix of its GitHub secrets is `MORK_BORG`, and the service account is `FIREBASE_SERVICE_ACCOUNT_CORPSEROLL_4A4E4`.

## Legal

Corpseroll is an independent production by J. Garrett Vorbeck and is not affiliated with Ockult Örtmästare Games or Stockholm Kartell. It is published under the MÖRK BORG Third Party License. MÖRK BORG is copyright Ockult Örtmästare Games and Stockholm Kartell. See [NOTICE](NOTICE).
