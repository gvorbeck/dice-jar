# Stonetop (Hearthfire)

Hearthfire is a companion for [Stonetop](https://www.kickstarter.com/projects/1956101682/stonetop), the tabletop RPG by Jeremy Strandberg. It runs at [hearthfire.camp](https://hearthfire.camp). The app is `apps/stonetop`, named for the game. Your whole party can manage characters, share the state of the game and look up playbook content from the browser.

The pages, the scripts, the data, premium and the deploy work the same in every game app: see [the game app guide](../../docs/game-app.md). This file has only what is different here.

Rules MCP server: `stonetop-rules`.

## What's in it

- Character sheets: one digital playbook for each playbook that the app supports.
- Custom arcana. A player writes their own minor or major arcanum with a name, tags, a description, and any mix of text boxes, checkbox lists and checkbox tracks. It saves in the character's `data.customArcana`, marks included.
- A GM playbook and a steading playbook for quick reference during play. The GM playbook has a Threats tab: write up each threat with its type, tracker, instinct, grim portents, impending doom and stakes, tick portents as they happen, move a threat between trackers, and cross it off when it ends.
- Places and NPCs on the steading playbook. A place has a name, tags and notes. An NPC has tags and relationships, and can link to a place. A map shows who is linked to whom.
- Free dice on every page: the players' sheets, the GM playbook and the steading playbook.

## Differences from the guide

- **No creator.** A character opens as a sheet, and the choices of the playbook are on it. A new character with only a playbook stays: the app does not delete it.
- **One character for each playbook.** The game page offers only the playbooks that nobody has, and the server refuses a second one. The list of characters has a grip and two buttons on each row, and they set the order for the whole table.
- **A name for a game.** You can also choose the ID. It gets a short random ending, so that nobody can guess it.
- **Its own backup** (`src/lib/gameBackup.ts`), with two buttons beside the name of the game: export and import. An import replaces the whole game, and saves the game of now to a file first. `supporterUntil` is not in the file, so premium stays with the game.
- **Notes with a lock.** One person at a time writes in a shared note.

## Routes

| Path                  |                                                                         |
| --------------------- | ----------------------------------------------------------------------- |
| `/g/:gameId/gm`       | The GM playbook (tabs: Reference, Session, Threats, World, Move Search) |
| `/g/:gameId/steading` | The steading playbook (tabs: Steading, Improvements, NPCs, Reference)   |
| `/game/...`           | Old addresses, forward to `/g/...`                                      |

An old character link names the playbook, and the app finds the character that has it.

## Where things are

```
src/
  main.tsx    starts the app with the shared pages, and lists the forwards of old links
  game.ts     what the shared pages need to know about the game
  panels.tsx  the sections that only this game has on the Game page
  steading.tsx, residents.tsx     the steading playbook
  gm.tsx, threats.tsx, move-search.tsx  the GM playbook
  character.tsx  the character sheet: its sections and its tabs. Each section, such as `stats.tsx` or `moves.tsx`, has a file
  custom/     components with their own markup: shared notes, dice drawer, relationship map, book text (`markdown.tsx`), hero, credits, forwards of old links
  theme.css   the look of the app, on the screen and on paper
  lib/        non-visual code: Firestore access (characterStore, steadingStore, gmStore, notes), dice, parsing
  model/      shared TypeScript types
  rules/      game data: moves, arcana, character creation, improvements. `gm/` holds the pages of the GM playbook as text
firestore.rules
functions/    the budget kill switch, the premium Functions (made in packages/supporter/server.ts) and the count of characters (packages/supporter/seats.ts)
scripts/      admin scripts (backup, restore, migration), and local-sub.ts (seeds a premium game in the emulator)
```

The admin scripts (`backup`, `restore`, `audit-backup`, `migrate-games`, `delete-game` and others) are described in [MIGRATION.md](MIGRATION.md).

## Data

The data is older than the shared pages. [MIGRATION.md](MIGRATION.md) has the history.

```
games/{gameId}                  name, createdAt, schemaVersion: 2, content, iWonder, steading, notes, notesLocks, restoreToken
                                characters: []   (kept empty)
games/{gameId}/characters/{id}  id, name, playbook, level, data, order
games/{gameId}/threats/{id}     id, name, type, tracker, order, and optionally instinct, description, portents, impendingDoom, stakes, crossedOff
games/{gameId}/rolls/{id}       id, characterId, characterName, moveName, stat, dice, mod, total, mode, band, createdAt, order, and optionally resource, dropped, burned, notation, breakdown
```

Unlike in the other apps, the rules let a browser change the game document, and change or delete a roll. A restore needs both. A sheet (`data`) holds at most 100 fields.

The `id` of a character added online is its playbook name, so the server holds one character of each playbook. A character added offline gets a random `id`.

The two playbooks save only what changed (`lib/steadingStore.ts`, `lib/gmStore.ts`). A plain field is written at once and waits on the device while there is no connection. The lists of people, places and improvements merge by `id` in a transaction, so two devices can add a resident at the same time. A transaction needs the server: without a connection, a changed list waits in the open tab, and the page shows "Saving…" until it is saved.

A threat is one document of the GM playbook's Threats tab. `type` is one of the eight threat types of the book: `affliction`, `beast`, `institution`, `macguffin`, `magical-entity`, `rabble`, `villain` or `wildcard`. `tracker` is `homefront`, `nearby` or `distant`. A threat holds at most 10 portents.

The game's `steading` holds `places`: a list of places, each with an `id`, a `name`, and optional `tags` and `notes`. An NPC in `residents` or `neighbors` has optional `tags` and a `placeId` that holds the id of a place. A steading that has no `places` yet shows the six starting places and the places of its old `placesOfInterest` list. The first save of any place writes the whole list. `placesOfInterest` is never written again.

The game's `steading` holds a free-text note for each season: `springNotes`, `summerNotes`, `autumnNotes` and `winterNotes`, all optional. Each note saves to its own field, so editing one season never overwrites another.

The schemas are in `src/lib/documentSchemas.ts`. A restore checks a backup with the same schemas. `src/lib/__tests__/rulesAgree.test.ts` fails when the app writes a field that no schema has.

## Deploying

[deploy-stonetop.yml](../../.github/workflows/deploy-stonetop.yml) deploys to the Firebase project `stonetop-d76fb`. The prefix of its GitHub secrets is `STONETOP`, and the service account is `FIREBASE_SERVICE_ACCOUNT_STONETOP_D76FB`.

## Legal

This app is unofficial fan content. Stonetop is designed by Jeremy Strandberg, and all game content belongs to its owners. The app is not affiliated with or endorsed by the Stonetop team. The contents of this directory are © [J. Garrett Vorbeck](https://iamgarrett.com), excepting the Stonetop intellectual property. The code is MIT (the root [LICENSE](../../LICENSE)). The Stonetop content and trade dress are covered by [NOTICE](NOTICE).

The playbook icons, Seasons Change move icons, and monster and artifact icons are part of the Stonetop trade dress. They are used with permission, and they are under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) with attribution. Jeremy Strandberg has [confirmed](https://discord.com/channels/538756448914767872/825767574176137226/1506483106109063208) that the trade dress is free to use in fan projects on that condition. Maps and illustrations by Lucie Arnoux are copyright and are not included in this project.
