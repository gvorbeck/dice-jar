# Corpseroll

Corpseroll is a character builder and party tracker for Mörk Borg. It is going to run at [corpseroll.dicejar.games](https://corpseroll.dicejar.games/) (shortcut: neither the domain nor the Firebase project exists yet; the launch checklist under "Deploying" sets them up). The app is `apps/mork-borg`, named for the game, the way knave is Glyph Quest.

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

The first four fields of a character are a copy of what the game page lists, so listing never parses a sheet. `character` is the sheet itself (`src/model/character.ts`). The rules don't let anyone list games or delete a game or a roll. Anyone with the link can delete a character, and that can't be undone. A character left within the app before anything was rolled, named or written is deleted, so the party doesn't fill with empty cards. Every write is checked against an allowed set of keys, string lengths and number ranges.

If you add a field to a document you have to add it to that document's `hasOnly` list (or, for the sheet, to `validCharacter`) in `firestore.rules`. `src/lib/characters.test.ts` catches this. Saves send only the fields that changed since that tab last read or wrote them.

## Deploying

Pushing to `main` will run [the workflow](../../.github/workflows/deploy-mork-borg.yml): build, deploy Firestore rules, deploy Functions (only when `functions/` changed), deploy Hosting to the `corpseroll-4a4e4` project.

Until the Firebase project exists the workflow runs by hand only (shortcut: its `push` trigger is kept in a comment at its top; restore it in step 12 below).

### Launch checklist

Everything the owner does by hand to put Corpseroll live at `corpseroll.dicejar.games`, in order. The steps marked **repo** are a PR through `dev` and `main`; the rest are consoles. Tick them off in the mork-borg column of [docs/firebase-project.md](../../docs/firebase-project.md) as you go.

**Firebase and Google Cloud**

1. Create the Firebase project at https://console.firebase.google.com. Done: its ID is `corpseroll-4a4e4` (display name corpseroll), and `.firebaserc` and the workflow use it.
2. Add a Web app to it (⚙ Project settings → Your apps → Web). Don't tick Firebase Hosting setup there; the deploy does it.
3. Put the project on the **Blaze** plan, linked to the **Firebase Payment** billing account (firebase-project.md step 1).
4. Create the Firestore database (Build → Firestore Database → Create, production mode). Any US location works; it can't be changed later. The deploy only writes rules; it can't create the database.
5. GitHub secrets at https://github.com/gvorbeck/dice-jar/settings/secrets/actions: `MORK_BORG_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_MESSAGING_SENDER_ID`, `_APP_ID` from the Web app's config (step 2). For your own `npm run mb`, copy the same values into `apps/mork-borg/.env` from `.env.example`.
6. The deploy service account and its six roles, then its JSON key as `FIREBASE_SERVICE_ACCOUNT_CORPSEROLL_4A4E4` (firebase-project.md steps 2 and 3).
7. Functions: turn on the APIs, grant the Pub/Sub and compute accounts their roles (including **Project Billing Manager**), and set the image cleanup policy (firebase-project.md step 4).
8. Optional for launch, App Check (firebase-project.md step 6): a reCAPTCHA Enterprise key for `corpseroll.dicejar.games`, `corpseroll-4a4e4.web.app` and `corpseroll-4a4e4.firebaseapp.com`, registered under App Check without enforcing, stored as `MORK_BORG_APPCHECK_SITE_KEY`.
9. First deploy: Actions → **Deploy mork-borg** → Run workflow (firebase-project.md step 7). Check `https://corpseroll-4a4e4.web.app` loads, makes a game and saves a character.
10. The $5 budget, connected to the `budget-alerts` topic the first deploy made (firebase-project.md step 5).
11. Firebase console → Hosting → **Add custom domain** → `corpseroll.dicejar.games`. It lists the DNS records to add; keep the page open for the next part.

**Squarespace** (dicejar.games' DNS is there)

1. Squarespace → Domains → `dicejar.games` → DNS → **Custom records** → Add record, once for each record Firebase listed, with Host `corpseroll`. That is usually an **A** record to Firebase's IP and a **TXT** record `hosting-site=…`; some setups also ask for a TXT on `_acme-challenge.corpseroll`. Copy each value exactly from Firebase.
2. Don't touch the apex records: the four `A` records to GitHub Pages serve dicejar.games itself.
3. Back in Firebase → Hosting, wait for the domain to show **Connected** and its certificate to be issued (minutes to a few hours). Check `https://corpseroll.dicejar.games` opens with no certificate warning.

**After it is live**

12. **repo:** in `deploy-mork-borg.yml`, restore the `push` trigger from the comment at its top and delete the shortcut comment, so a release deploys it.
13. **repo:** on the landing page, give Corpseroll its `url: 'https://corpseroll.dicejar.games/'` and a card look in `apps/dice-jar/src/apps.ts` (it shows as "Coming soon" until then), and update `apps/dice-jar/e2e/home.spec.ts`, which expects it unlinked.
14. **repo:** drop the shortcut in this README's first paragraph, and fill in the mork-borg column of docs/firebase-project.md.
15. A week or two later: App Check's verified share, then enforce (firebase-project.md step 6.5).
16. Before or soon after launch: connect the `mork-borg-rules` MCP server and run the rules audit AGENTS.md asks of every app.

Rules go out before the new build, so adding a field takes two releases (allow it, then use it) and removing one also takes two.

| Function           | Region   | Does                                                                     |
| ------------------ | -------- | ------------------------------------------------------------------------ |
| `budgetKillSwitch` | us-east1 | Turns billing off at the $5 budget; to recover, see delta-green's README |

## Legal

Corpseroll is an independent production by J. Garrett Vorbeck and is not affiliated with Ockult Örtmästare Games or Stockholm Kartell. It is published under the MÖRK BORG Third Party License. MÖRK BORG is copyright Ockult Örtmästare Games and Stockholm Kartell. See [NOTICE](NOTICE).
