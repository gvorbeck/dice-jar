# If a site was shut off for going over budget

Every app's Firebase project has a $5/month budget. When the month's actual cost reaches it, the `budgetKillSwitch` Function unlinks the project's billing account. Everything that costs money stops, so the site, the database or both stop working. You get budget emails at 50%, 90% and 100%. How the budget and the Function are set up is in [firebase-project.md](firebase-project.md) step 5.

Don't just turn billing back on. This month's cost is still over the budget, so the next budget alert (about every 30 minutes) shuts it off again. Do these in order:

1. **Find what cost money.** In the Google Cloud console, go to Billing → Reports. Set Group by to "SKU" and the time range to the current month. Usually it's Firestore reads or writes, or Cloud Functions.
2. **Find who did it.** In the Firebase console, check Firestore → Usage for the spike. If the app has Functions that take outside traffic, check Functions → Logs too, or run `firebase functions:log`. A single game ID or character showing up thousands of times is spam.
3. **Stop the cause before going back online.** For example:
   - Enforce App Check (Firebase console → App Check → Cloud Firestore → Enforce). App Check makes Firestore refuse requests that don't come from the real site.
   - Delete the spam game in the Firestore console.
   - Fix whatever rule or code let it through.
4. **Raise the budget for the rest of the month.** In Billing → Budgets & caps, edit the project's budget. Set the amount above what's already been spent, for example spent + $5. Save it. Skip this step if it's the 1st of a new month, because the cost has reset.
5. **Turn billing back on.** In the Firebase console, open ⚙ → Usage and billing → Details & settings → Modify plan, and choose Blaze with the "Firebase Payment" billing account. Or, in the Cloud console, go to Billing → Account management for the project, then Link a billing account → "Firebase Payment".
6. **Check it works.** See the table below.
7. **On the 1st of next month,** set the budget back to $5.

Don't leave billing off for long. Google may eventually delete resources in a project with no billing account.

| App         | Project ID         | Check it works                                                                                                                                                  |
| ----------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| delta-green | `codename-dg`      | Open [yourcodena.me](https://yourcodena.me/), open a game and make a roll. If Functions don't respond after 10 minutes, run `firebase deploy --only functions`. |
| stonetop    | `stonetop-d76fb`   | Open [hearthfire.camp](https://hearthfire.camp/), open a character and change something.                                                                        |
| bfrpg       | `codex-quest`      | Open [codex.quest](https://codex.quest/), sign in and open a character.                                                                                         |
| knave       | `glyph-quest`      | Open [glyph.quest](https://glyph.quest/), open a game and make a roll.                                                                                          |
| mork-borg   | `corpseroll-4a4e4` | Open [corpseroll.dicejar.games](https://corpseroll.dicejar.games/), open a game and make a roll.                                                                |
| mothership  | `flatline-cac94`   | Open [flatline.dicejar.games](https://flatline.dicejar.games/), open a crew and make a roll.                                                                    |
