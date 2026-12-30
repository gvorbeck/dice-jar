# New game

A game app is a game file, its views, its rules and a stylesheet. `packages/app` makes every page from them: Home, Game, the creator and the sheet. What the finished app then has, from its data to its deploy, is in [game-app.md](game-app.md).

## Examples

- The smallest game: [`packages/app/contract.test.tsx`](../packages/app/contract.test.tsx). It has every shared control once. A test runs it, so it is never out of date.
- The HTML that the stylesheet gets: [`packages/app/contract.txt`](../packages/app/contract.txt).
- The types, with a comment on each option: [`packages/app/types.ts`](../packages/app/types.ts).
- A whole app: `apps/mork-borg` (long pages), `apps/knave` (one creator step at a time), `apps/mothership` (two records, a section of the Game page).

## What a new game writes

The line counts are those of the three apps above.

| File                                                                                                                                              | Lines, about          |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `src/game.ts`, `src/main.tsx`                                                                                                                     | 40, 15                |
| `src/character.tsx`: the steps of the creator and the sections of the sheet                                                                       | 400 to 550            |
| `src/model/character.ts`: the schema, an empty record, the summary                                                                                | 100                   |
| `src/rules/`, `src/theme.css`, `src/custom/`                                                                                                      | the game and the look |
| `src/firestore.rules.test.ts`: writes `firestore.rules`                                                                                           | 15                    |
| `test/stored.ts`, `test/firestore.rules.test.ts`                                                                                                  | 35, 5                 |
| `e2e/game.spec.ts`: calls the shared tests (`gameSuite`, `recordSuite`)                                                                           | 30                    |
| `e2e/flows.spec.ts`: the rules that only this game has                                                                                            | the game              |
| `vite.config.ts`, `playwright.config.ts`, `vitest.rules.config.ts`                                                                                | 3 each                |
| Copied, then the names change: `index.html`, `404.html`, `package.json`, `tsconfig`, `.env*`, `.firebaserc`, `firebase.json`, the deploy workflow | 300                   |
| Copied, no change: `functions/`                                                                                                                   | 160 and a lockfile    |
| Written by code: `firestore.rules`, the headers in `firebase.json`                                                                                | 0                     |

## Order of work

1. The copied files, from `apps/mork-borg`.
2. `src/model/character.ts`, then `npx vitest run src/firestore.rules.test.ts -u`. The command writes `firestore.rules`.
3. `src/rules/`, tests first. Each rule comes from the rules MCP server of the game and names its page.
4. `src/character.tsx`. Each section is a function that gets `record`, `field`, `up` and `act`:
   - `field('hp')` binds a control to a field.
   - `up` makes a plain change. It is saved.
   - `act` takes what a rule returned. It is saved, shown and written to the roll log.
   - `name` puts a pencil at the title of the sheet.
   - `missing`, `ask` and `fold` give a section of the sheet a warning mark, a short text such as "Choose 1", and a button that shows only what the player picked.
   - `Head` draws the top of the page around the title.
   - The sheet has Undo without work. The button names the `label` of the result, or the field that changed.
5. `src/game.ts`. A game that needs its own form of a shared page has these options:
   - `home`: the part of the Home page that starts or opens a game.
   - `title`: the top of the Game page.
   - `add` of a record: the question before a new record, such as "Which playbook?".
   - `cards` of a record: the list on the Game page.
6. `src/theme.css`. It sets every color and shape. The layout of a page is CSS too:
   - A long page shows every section. A page of steps hides each section without `data-current`.
   - Sections with the same `tab` open together. A section with `tab: false` is always open.
   - A rule for one section starts with `[data-page='record']`, `.create` or `.sheet`, because the Game page can have a section of the same name.
   - `Dice` shares what it does, not how it looks. Give it a form that fits the game: slabs in Corpseroll, tiles in Glyph Quest, a keypad in Delta Green, a drawer at the edge of the screen in Hearthfire (`src/custom/DiceDrawer.tsx`). The terminal of Flatline does the job of `Dice`.
7. `e2e/`. `recordSuite` tests saving, two browsers, print, links and accessibility for each record.
8. The readiness checks in [bringing-in-an-app.md](bringing-in-an-app.md).

## A part that no shared control has

"Shared pages" in [AGENTS.md](../AGENTS.md) gives the order: CSS first, `src/custom/` near the end.

## Theme checks

- Text stays readable under the pointer. A light face needs dark text, also in the parts inside it.
- The bar of the last roll never hides the focus: `scroll-padding-bottom` on `html` is as high as the bar.
- `freeRoll` in `@dice-jar/app/freeRoll` rolls the dice that a player types.
