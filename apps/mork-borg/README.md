# Corpseroll

Corpseroll is a character builder and party tracker for Mörk Borg. It is going to run at [corpseroll.com](https://corpseroll.com/) and [mork-borg.dicejar.games](https://mork-borg.dicejar.games/) (shortcut: neither the domains nor the Firebase project exist yet, set them up before the first deploy). The app is `apps/mork-borg`, named for the game, the way knave is Glyph Quest.

It rolls a character the way the book does (Barebones p. 21): a class if you like, abilities and hit points, equipment, weapon and armor, and a name if you wish. After that you keep playing from the sheet. A game keeps everyone's characters and rolls in one place. There are no accounts.

Rules MCP server: `mork-borg-rules`. Every rule in `src/rules` cites its book and page.

## What's in it

- Classless characters (4d6 drop lowest on two abilities) and twelve optional classes: the six in the Barebones Edition, four from Feretory (Cursed Skinwalker, Pale One, Dead God's Prophet, Forlorn Philosopher) and two from Heretic (Sacrilegious Songbird, Shedding Vicar). Each class rolls its own silver, Omens, HP die, ability adjustments, weapon and armor dice, starting scrolls and its own table (starting items, specialties, gifts, shapes).
- Shared games. You get an ID like `karg-wemut-7f3k2a` and send the link to people. Anyone with the link can read and write the game. It's unlisted, not secret.
- A sheet for play: HP with broken (and the broken table) and dead, rest, infection, Omens and how to regain them, daily Powers, armor type and tier, silver, carrying capacity, class rules, getting better, notes.
- Tests, melee and ranged attacks and defence against a DR that already counts armor, burden and class, with crits and fumbles; free dice (`2d6+1`). Every roll goes to the game's log, which can't be edited.
- The home page remembers the last five games you opened in this browser.

Left out for now: the optional tables (terrible traits, broken bodies, bad habits, troubling tales), class origin tables and naming tables (Pale One, Dead God's Prophet), Herbmaster decoctions, the shop, Feats (Heretic), a GM screen, backup and import, a Discord bot. The sheet shows a class's table result by name and points at the book for the rest.

## Routes

| Path                        |                                     |
| --------------------------- | ----------------------------------- |
| `/`                         | Open a game by ID or make a new one |
| `/g/:gameId`                | A game's party and roll log         |
| `/g/:gameId/c/:characterId` | One character, creation and sheet   |

Anything else redirects to `/`.

## Stack

React 19, TypeScript, Vite, React Router, React Aria Components, Zod, Firebase (Firestore, Hosting, optional App Check). Tests are Vitest and Playwright. Lint is ESLint with jsx-a11y.

## Running locally

Use Node 24, since that's what CI runs.

```bash
npm install
```

```bash
cp .env.example .env
```

Until the Firebase project exists, run it against the local emulator instead (Java 21, no `.env`; the data is gone when you stop it):

```bash
npm run mb:local
```

Once it exists, put the Firebase project's values in `.env`. `VITE_APPCHECK_SITE_KEY` is optional; see knave's README for how App Check and its debug token work, which is the same here.

```bash
npm run mb
```

Other scripts (run with `-w apps/mork-borg`):

|                      |                                                                         |
| -------------------- | ----------------------------------------------------------------------- |
| `npm run build`      | Typecheck, then build to `dist/`                                        |
| `npm test`           | Run the tests once                                                      |
| `npm run check`      | Lint, typecheck, unused code (knip), unit tests with the coverage floor |
| `npm run test:rules` | `firestore.rules` against the emulator (needs Java 21)                  |
| `npm run test:e2e`   | Click-through tests and the accessibility scan (needs Java 21)          |

## Where things are

```
src/
  pages/    Home, Game, Character (each loaded separately)
  rules/    the book's rules as functions (index.ts), its tables (data/tables.ts) and the classes (data/classes.ts)
  model/    the Zod schema of a character
  lib/      Firestore, game IDs, diff saves, titles
  ui/       form controls (react-aria) built from the design system, small shared pieces, the logo
  styles/   tokens.css and corpseroll.css from the Corpseroll design system, app.css for layout
  Creator.tsx  Sheet.tsx  Inventory.tsx  Roller.tsx  Abilities.tsx
firestore.rules
functions/  the budget kill switch
```

The look is the Corpseroll design system: acid bile and pitch, blackletter titles over huge numerals, tilted cards. `src/styles/tokens.css` and `src/styles/corpseroll.css` are copies of the design system's files (minus its Google Fonts import: the fonts are self-hosted from `@fontsource`). Don't edit them by hand; change the design system and copy them again. The design system's own React components are rebuilt in `src/ui` on React Aria, using its `cr-` classes.

## Data

Firestore, no auth. Knowing a game's ID is the only thing that gets you into it.

```
games/{gameId}                      { createdAt, schemaVersion }                      never changes
games/{gameId}/characters/{id}      { name, className, hp, hpMax,                     create, update, delete
                                      character, createdAt, updatedAt }
games/{gameId}/rolls/{id}           { characterId, characterName, label, detail,      create only
                                      total, createdAt }
```

The first four fields of a character are a copy of what the game page lists, so listing never parses a sheet. `character` is the sheet itself (`src/model/character.ts`). The rules don't let anyone list games or delete a game or a roll. Anyone with the link can delete a character, and that can't be undone. Every write is checked against an allowed set of keys, string lengths and number ranges.

If you add a field to a document you have to add it to that document's `hasOnly` list (or, for the sheet, to `validCharacter`) in `firestore.rules`. `src/lib/characters.test.ts` catches this. Saves send only the fields that changed since that tab last read or wrote them.

## Deploying

Pushing to `main` will run [the workflow](../../.github/workflows/deploy-mork-borg.yml): build, deploy Firestore rules, deploy Functions (only when `functions/` changed), deploy Hosting to the `corpseroll` project.

Until the Firebase project exists the workflow runs by hand only (shortcut: restore its `push` trigger, kept in a comment at its top, after these steps). Before the first deploy:

1. Create the Firebase project and put its ID in `.firebaserc` and the workflow (the placeholder is `corpseroll`).
2. Do every step in [docs/firebase-project.md](../../docs/firebase-project.md) and fill in the mork-borg column there. The secrets are `MORK_BORG_FIREBASE_*`, `MORK_BORG_APPCHECK_SITE_KEY` and `FIREBASE_SERVICE_ACCOUNT_CORPSEROLL`.
3. Add `mork-borg` to the DNS of dicejar.games, buy or point `corpseroll.com`, and add both in the Firebase console → Hosting.
4. List it on the dice-jar landing page (`apps/dice-jar/src/apps.ts`) once it is live.

Rules go out before the new build, so adding a field takes two releases (allow it, then use it) and removing one also takes two.

| Function           | Region   | Does                                                                     |
| ------------------ | -------- | ------------------------------------------------------------------------ |
| `budgetKillSwitch` | us-east1 | Turns billing off at the $5 budget; to recover, see delta-green's README |

## Legal

Corpseroll is an independent production by J. Garrett Vorbeck and is not affiliated with Ockult Örtmästare Games or Stockholm Kartell. It is published under the MÖRK BORG Third Party License. MÖRK BORG is copyright Ockult Örtmästare Games and Stockholm Kartell. See [NOTICE](NOTICE).
