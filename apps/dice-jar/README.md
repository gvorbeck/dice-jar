# Dice Jar

The landing page at [dicejar.games](https://dicejar.games/): what Dice Jar is, a card for each app, and the privacy and terms pages that every app links to. It is a static site, so it has no accounts, no Firebase project, no `firestore.rules` and no rules MCP server.

## What's in it

- A card for each app, with its name, game, a short description and a link. An app without a `url` shows as "Coming soon".
- The privacy page at `/privacy` (`privacy.html`, `src/Privacy.tsx`). It covers every app. The shared footer (`DiceJarFooter` in `@dice-jar/browser`) links it, so a change in what an app stores updates this page.
- The terms page at `/terms` (`terms.html`, `src/Terms.tsx`): the free apps, the supporter subscription, refunds and the publisher lines. The shared footer links it too, so a change in what premium gives updates this page.
- The messages every app shows in a banner. See [Posting a message](#posting-a-message).

## Stack

React 19, TypeScript and Vite, with plain CSS and tokens. Tests are Vitest and Playwright.

## Running locally

Use Node 24 (see `.nvmrc`). Install once, at the repo root:

```bash
npm install
```

```bash
npm run dj
```

Other scripts (run with `-w apps/dice-jar`):

|                    |                                                                         |
| ------------------ | ----------------------------------------------------------------------- |
| `npm run build`    | Typecheck, then build to `dist/`                                        |
| `npm run preview`  | Serve the build                                                         |
| `npm test`         | Run the tests once                                                      |
| `npm run check`    | Lint, typecheck, unused code (knip), unit tests with the coverage floor |
| `npm run test:e2e` | Click-through tests and the accessibility scan                          |

## Where things are

```
src/
  apps.ts       the app cards
  Privacy.tsx   the privacy page; main.tsx shows it when the root has data-page="privacy"
  Terms.tsx     the terms page; main.tsx shows it when the root has data-page="terms"
  alerts.test.ts  checks the shape of public/alerts.json
  styles/       tokens.css (the brand palette and fonts), app.css, fonts/
public/
  alerts.json   the messages every app shows in a banner
  logo-*.webp   the logo, exported from the 1254 px master PNG with `cwebp -resize 560 0` and `-resize 1120 0`
  favicon.svg   a simplified d20, since the full logo is unreadable at 16 px
```

The brand design document is the source for `tokens.css`. The contrast note there says which colors may be text.

## Posting a message

`GlobalAlerts` in `@dice-jar/browser` fetches `https://dicejar.games/alerts.json` and shows each message in a banner. Add an entry to the `alerts` list in `public/alerts.json`:

```json
{ "id": "2026-12-maintenance", "type": "warning", "message": "Short maintenance on Friday.", "apps": ["bfrpg"], "dismissible": true }
```

- `id`: unique, and never reused. A reader dismisses by id, so a reused id stays hidden for anyone who closed it.
- `type`: `info`, `warning`, `error` or `success`. An error is announced to screen readers at once. The rest are announced politely.
- `message`: plain text.
- `apps`: which apps show it (`delta-green`, `stonetop`, `bfrpg`, `knave`, `mork-borg`). Leave it out to show it in all of them.
- `dismissible`: `true` adds a close button. Left out, the message stays until you remove it.

To take a message down, delete its entry. Merge the change to `main`, and only the landing page deploys. An entry that doesn't fit this shape is skipped by the apps, and `src/alerts.test.ts` fails on it, so the mistake shows up in CI. The apps' Content-Security-Policy lists `https://dicejar.games` under `connect-src`. A new app that shows alerts needs the same.

## Deploying

Pushing to `main` runs [deploy-dice-jar.yml](../../.github/workflows/deploy-dice-jar.yml): build, then publish to GitHub Pages. It needs no secrets. Pages can't send custom headers, so this page has no Content-Security-Policy header like the other apps. The GitHub settings it needs (Pages source, custom domain, DNS) are in the root [README](../../README.md#github-settings).

## Legal

The contents of this directory, the code and the Dice Jar logo and artwork alike, are © J. Garrett Vorbeck and released under the MIT license in the root [LICENSE](../../LICENSE). The one exception is the Departure Mono font in `src/styles/fonts`, which is © 2022 to 2024 Helena Zhang and released under the SIL Open Font License 1.1 (see `src/styles/fonts/OFL.txt`). This directory holds no game content. The games named on the page belong to their owners. See [NOTICE](NOTICE).
