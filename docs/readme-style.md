# README style

Each app's README is written the same way, so a reader finds the same thing in the same place in every app.

- A game app that uses `packages/app` has a short README. [game-app.md](game-app.md) holds everything that is the same in these apps: the pages, the scripts, the files, the data, premium, the password, Discord, the Functions and the deploy. The README links to it, and has only what the game has more, less or in another way. If a fact becomes true for all of them, it moves to the guide.

- Sections, in this order: the app's name with a short summary (what it is, which game, where it runs, accounts or none, and its `Rules MCP server:` line), `What's in it`, `Differences from the guide`, `Routes`, `Stack`, `Running locally`, `Where things are`, `Data`, any app-specific sections, `Deploying`, `Legal`. Leave out a section that does not apply or that has nothing beyond the guide. Never rename one.
- A README says what is true and stays true. Work that is planned, one-time or has a date goes in a GitHub issue with the label `planned`. Examples: a first release, a cleanup, a known gap, App Check enforcement. Close the issue when the work is done. A README never carries a to-do list.
- An app-specific section is for something lasting that only that game or app has, such as the Discord bot of delta-green. If two apps have it, it goes in `docs/`. Step-by-step runbooks for admin scripts go in the `MIGRATION.md` of the app, like the one in stonetop.
- Voice: plain words, present tense, short sentences, "you" for steps. Explain a technical term the first time it appears. No em dashes, no "not X, but Y", no badges, emoji, banners or sales words.
- Facts only. Check every route, field, script, secret name and project ID against the code or the deploy workflow. List only scripts that are in the `package.json` of the app. `Legal` says what the `LICENSE` or `NOTICE` of the app says.
- Say a thing once. Steps that several apps share (budget shut-off, App Check, Firebase project setup) live in `docs/`. A README links to them. Never copy them into an app.
- The root README covers the repo, not an app. It follows the voice rules, not the section list.
