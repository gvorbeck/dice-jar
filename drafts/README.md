# Drafts

Every page of the five game apps with sample records, without Firebase and without a key. Use them to look at a change of the shared pages in all the games at once.

## Local use

- `npm run drafts` builds the drafts and opens a list of them at <http://localhost:4300>. A new tab starts a new record.
- After a change of the code, stop `npm run drafts` and start it again.

## Content

- `apps/<app>/draft/main.tsx`: the records of the app. The views and the look are those of the app (`apps/<app>/src`).
- `packages/app/draft.tsx`: opens a record without Firebase.
- `drafts/`: the list, the shapes and the browser checks.
- The notes of Hearthfire save to `localStorage` (`apps/stonetop/draft/notes.ts`): two tabs show the lock.

## Checks

- `npm run check` covers the drafts too.
- `npm run drafts -- --build`, then `node drafts/behavior.js` and `node drafts/html.js`: the browser checks.
