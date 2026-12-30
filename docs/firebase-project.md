# Setting up an app's Firebase project

Every app has its own Firebase project. These steps are done once per project, by the owner, in the Google Cloud and Firebase consoles. The deploy workflow can't do them: its service account is deliberately not allowed to change IAM, billing or APIs. Skip one and the first deploy fails partway, after the Firestore rules are already live.

Do them in order before the app's first release. Most steps have a command-line form too. It needs the Google Cloud CLI (`gcloud`, installed with `brew install --cask gcloud-cli` on a Mac, or already in Google Cloud Shell), signed in with `gcloud auth login`, `gh` signed in with `gh auth login`, and `jq`. Cloud sessions are not signed in to the owner's accounts, so the owner runs these commands. In every URL below, `PROJECT` is the project ID (e.g. `glyph-quest`) and `NUMBER` is the project number (shown in the Firebase console under ⚙ Project settings, and in the `NUMBER-compute@developer.gserviceaccount.com` account on the IAM page). `APP` is the secret prefix the app's deploy workflow uses (e.g. `KNAVE`).

## 1. Plan and billing

The app's Firebase project is on the Blaze plan, linked to the **Firebase Payment** billing account, like every other app. Check: https://console.cloud.google.com/billing → **Your projects**. Functions and App Check's reCAPTCHA Enterprise need Blaze.

## 2. GitHub secrets

At https://github.com/gvorbeck/dice-jar/settings/secrets/actions, one per value the workflow reads (`grep -o 'secrets\.[A-Z_]*' .github/workflows/deploy-<app>.yml`):

- `APP_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_MESSAGING_SENDER_ID`, `_APP_ID`: the web app's config, from Firebase console → ⚙ Project settings → Your apps. An app moved in from an old repo has them in that repo's local `.env*` file; GitHub never shows a secret's value, so they can't be copied repo to repo. Set each without printing it: `grep '^NAME=' file | cut -d= -f2- | tr -d '"\n' | gh secret set APP_FIREBASE_X -R gvorbeck/dice-jar`.
- `FIREBASE_SERVICE_ACCOUNT_<PROJECT>`: a JSON key for the deploy account (step 3). `<PROJECT>` is the project ID in capitals with `_` for `-` (`FLATLINE_CAC94`). Type it out in commands, because a shell reads `<` as a file to read from. `gh secret set FIREBASE_SERVICE_ACCOUNT_<PROJECT> -R gvorbeck/dice-jar < ~/Downloads/key.json`, then delete the file.
- `APP_APPCHECK_SITE_KEY`: step 6. Optional for the first deploy: without it App Check is off.

The six config values from the command line, for a project with one web app:

```bash
cfg=$(npx firebase-tools@15.34.1 apps:sdkconfig WEB --project PROJECT --json | jq '.result.sdkConfig')
for pair in apiKey:API_KEY authDomain:AUTH_DOMAIN projectId:PROJECT_ID storageBucket:STORAGE_BUCKET messagingSenderId:MESSAGING_SENDER_ID appId:APP_ID; do
  gh secret set "APP_FIREBASE_${pair#*:}" -R gvorbeck/dice-jar --body "$(jq -r ".${pair%%:*}" <<<"$cfg")"
done
```

## 3. The deploy service account

Use the `github-action-…@PROJECT.iam.gserviceaccount.com` account Firebase made for the repo that first deployed Hosting, or make one. At https://console.cloud.google.com/iam-admin/iam?project=PROJECT, it needs:

| Role                   | For                                                          |
| ---------------------- | ------------------------------------------------------------ |
| Firebase Hosting Admin | Hosting (with API Keys Viewer and Cloud Run Viewer)          |
| Firebase Rules Admin   | Firestore rules                                              |
| Cloud Functions Admin  | Functions                                                    |
| Service Account User   | Functions run as the compute account                         |
| Service Usage Consumer | the deploy checks which APIs are on                          |
| Pub/Sub Editor         | creates the `budget-alerts` topic the kill switch listens on |

Then Service accounts → that account → Keys → Add key → JSON, and step 2.

The same from the command line, with a new account named `github-deploy`. The last two roles are the viewers Hosting needs:

```bash
gcloud iam service-accounts create github-deploy --project PROJECT --display-name "GitHub deploy"
for r in firebasehosting.admin firebaserules.admin cloudfunctions.admin iam.serviceAccountUser serviceusage.serviceUsageConsumer pubsub.editor serviceusage.apiKeysViewer run.viewer; do
  gcloud projects add-iam-policy-binding PROJECT --member "serviceAccount:github-deploy@PROJECT.iam.gserviceaccount.com" --role "roles/$r" --condition=None
done
gcloud iam service-accounts keys create key.json --iam-account github-deploy@PROJECT.iam.gserviceaccount.com
gh secret set FIREBASE_SERVICE_ACCOUNT_<PROJECT> -R gvorbeck/dice-jar < key.json
rm key.json
```

## 4. Functions: one-time grants and APIs (apps with `functions/`)

A Pub/Sub-triggered Function (the budget kill switch) needs these the first time. Only an owner can grant them.

1. Turn on the APIs Functions need, all at once: https://console.cloud.google.com/flows/enableapi?apiid=cloudfunctions.googleapis.com,cloudbuild.googleapis.com,artifactregistry.googleapis.com,run.googleapis.com,eventarc.googleapis.com,pubsub.googleapis.com,cloudbilling.googleapis.com&project=PROJECT → Enable. The deploy account can't turn APIs on, so without them the deploy fails with "requires the Cloud Build API to be enabled" or "Permissions denied enabling run.googleapis.com".
2. At https://console.cloud.google.com/iam-admin/iam?project=PROJECT, **Grant access** twice:
   - `service-NUMBER@gcp-sa-pubsub.iam.gserviceaccount.com`: **Service Account Token Creator**. If it says the account doesn't exist, run the deploy once (it creates it) and try again.
   - `NUMBER-compute@developer.gserviceaccount.com`: **Cloud Run Invoker**, **Eventarc Event Receiver** and **Project Billing Manager**. The last is what lets the kill switch unlink billing; without it the deploy passes but the switch fails with "permission denied" the day it fires.
3. Set the image cleanup policy, or every non-interactive Functions deploy fails (the workflow deploys without `--force` on purpose). Logged in to the Firebase CLI as the owner:
   ```bash
   npx firebase-tools@15.34.1 functions:artifacts:setpolicy --project PROJECT --location us-east1 --days 1 --force
   ```
   If it says there is no repository yet, run the deploy once (it builds the image, then stops on this) and run it again.

Steps 1 and 2 from the command line:

```bash
gcloud services enable cloudfunctions.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com run.googleapis.com eventarc.googleapis.com pubsub.googleapis.com cloudbilling.googleapis.com --project PROJECT
NUMBER=$(gcloud projects describe PROJECT --format='value(projectNumber)')
gcloud projects add-iam-policy-binding PROJECT --member "serviceAccount:service-$NUMBER@gcp-sa-pubsub.iam.gserviceaccount.com" --role roles/iam.serviceAccountTokenCreator --condition=None
for r in run.invoker eventarc.eventReceiver billing.projectManager; do
  gcloud projects add-iam-policy-binding PROJECT --member "serviceAccount:$NUMBER-compute@developer.gserviceaccount.com" --role "roles/$r" --condition=None
done
```

## 5. Budget and kill switch

https://console.cloud.google.com/billing/budgets → Create budget: scope the one project, $5, thresholds 50/90/100% of **actual** cost, and under Manage notifications connect the `budget-alerts` topic in that project (the first Functions deploy creates it; without Pub/Sub Editor on the deploy account it fails with "Unexpected error creating Pub/Sub topic"). What to do when the kill switch fires is in [budget-shutoff.md](budget-shutoff.md).

## 6. App Check

1. Enable https://console.cloud.google.com/apis/library/recaptchaenterprise.googleapis.com?project=PROJECT.
2. https://console.cloud.google.com/security/recaptcha?project=PROJECT → Create key: Web, no checkbox challenge, domains: every custom domain plus `PROJECT.web.app` and `PROJECT.firebaseapp.com`. Copy its ID (starts `6L`).
3. https://console.firebase.google.com/project/PROJECT/appcheck/apps → the web app → reCAPTCHA Enterprise → paste the key → Save. Don't enforce yet.
4. Store it as `APP_APPCHECK_SITE_KEY` (step 2).
5. After a week or two of real traffic, check Firestore's verified share on the App Check page (App Check → APIs → Cloud Firestore) and enforce, as issue #147 describes. Enforcing blocks every request without a token. Tabs still open on a build from before App Check stop saving until they refresh, and so does anything else that talks to Firestore as a browser. The admin scripts use the Admin SDK and are not affected.

Each app's App Check state (off, monitoring or enforced) is in the table at the end of this file. Update it when you change it.

### Running the dev server against production

Once App Check is enforced, `npm run dev` against production data needs a debug token. In the Firebase console, go to App Check → Apps → your web app → ⋮ → Manage debug tokens → Add debug token. Put it in the app's `.env` as `VITE_APPCHECK_DEBUG_TOKEN`. Only the dev server reads it, and a build never does. Anyone with the token can pass App Check, so keep it out of git, and revoke it in the same dialog if it leaks. Without `VITE_APPCHECK_SITE_KEY`, App Check does not start at all.

## 6b. Premium (apps with the `supporter*` Functions)

The premium Functions read two Firebase secrets: the Polar token, `POLAR_TOKEN`, and the owner code, `OWNER_CODE`. Delta Green has no premium, but its password Functions read `OWNER_CODE`: do steps 1, 2 and 5 only. A deploy of an app that has them fails until these are done. Only an owner can do them.

1. Enable https://console.cloud.google.com/apis/library/secretmanager.googleapis.com?project=PROJECT.
2. Give the deploy account (step 3) the **Secret Manager Admin** role. The deploy lets the Function read the secret, and it needs this role to do so.
3. Make a Polar organization access token: Polar dashboard → Settings → Developers → New token, with the `license_keys:read` and `license_keys:write` scopes. Use the live dashboard (polar.sh), because `packages/supporter/server.ts` calls the live API.
4. Store the token. Logged in to the Firebase CLI as the owner, run the command below and paste the token at the prompt, never in a file or a chat:
   ```bash
   npx firebase-tools@15.34.1 functions:secrets:set POLAR_TOKEN --project PROJECT
   ```
5. Store the owner code. Typed into a game's premium section, it turns premium on for that game with no subscription, on any number of games, and the same code turns it off. Make it random and at least 20 characters long: a shorter code turns the owner code off. Use one code in every project, and keep it in a password manager. If it leaks, set a new one: premium ends for every game on the old code at its next daily renewal. Paste it at the prompt:
   ```bash
   npx firebase-tools@15.34.1 functions:secrets:set OWNER_CODE --project PROJECT
   ```

The same steps 1 and 2 from the command line:

```bash
gcloud services enable secretmanager.googleapis.com --project PROJECT
gcloud projects add-iam-policy-binding PROJECT --member "serviceAccount:github-deploy@PROJECT.iam.gserviceaccount.com" --role roles/secretmanager.admin --condition=None
```

## 6c. Anonymous sign-in (apps with game passwords)

A game password lets a browser in by its anonymous Firebase sign-in. Until it is on, Set password and Unlock fail with "Something went wrong". Only an owner can do it.

1. Firebase console → Build → Authentication → Get started (first time only).
2. Sign-in method → Add new provider → Anonymous → Enable → Save.
3. If the browser API key (the `*_FIREBASE_API_KEY` secret) has API restrictions in Google Cloud console → APIs and services → Credentials, add **Identity Toolkit API** and **Token Service API** to it.

## 6d. Discord bot (apps with `discordBot`)

1. In the [Discord Developer Portal](https://discord.com/developers/applications), make one application for the app.
2. Put its public key in the app's `functions/.env.PROJECT` as `DISCORD_PUBLIC_KEY=...` and commit it.
3. Before the release that brings the bot, turn on the Cloud Scheduler API and give the deploy account **Cloud Scheduler Admin**. Without it, every Functions deploy fails at `keepBotWarm`, and Hosting does not deploy.
4. After the deploy, set the application's Interactions Endpoint URL to the `discordBot` Function's URL: `https://REGION-PROJECT.cloudfunctions.net/discordBot`.
5. Register the commands: `npm --prefix apps/APP/functions run discord:register`.

## 6e. Firestore triggers (`rollToDiscord`, `characterMade`, `characterGone`)

A Firestore trigger runs with the database. With the database in `nam5`, the Function is in `us-central1`. Before the release that brings the first trigger of an app:

- Give the deploy account **Cloud Datastore Index Admin**, so the deploy can read where the database is.
- Set the image cleanup policy for that region too (step 4, item 3, with `--location us-central1`). If it says there is no repository yet, run the deploy once and run the command again.

## 7. First deploy

Actions → **Deploy &lt;app&gt;** → Run workflow on `dev` (or release). A step that fails names what's missing; fix it, then `gh run rerun <id> --failed`. Right after a role is granted, Functions can fail with "Validation failed for trigger … Caller does not have required permission": the grant hasn't spread yet, so wait a few minutes and rerun. If the project already has Functions the code doesn't (left over from an old repo), the deploy stops and names them, since it never deletes a Function on its own. Check nothing still calls them (their invocations in the Cloud console), then delete them: `npx firebase-tools@15.34.1 functions:delete NAME --region REGION --project PROJECT --force`. Check the site loads, opens a game and saves.

## Where each app stands

Updated by whoever completes a step. ✓ done, ✗ missing, n/a not needed, ? not checked.

| Step                      | delta-green | stonetop   | bfrpg      | knave      | mork-borg  | mothership |
| ------------------------- | ----------- | ---------- | ---------- | ---------- | ---------- | ---------- |
| 2 Secrets                 | ✓           | ✓          | ✓          | ✓          | ✓          | ✓          |
| 3 Deploy account roles    | ✓           | ✓          | ✓          | ✓          | ✓          | ✓          |
| 4 Functions grants, topic | ✓           | ✓          | ✓          | ✓          | ✓          | ✓          |
| 4 Project Billing Manager | ✓           | ✓          | ✓          | ✓          | ✓          | ✓          |
| 5 Budget and kill switch  | ✓           | ✓          | ✓          | ✓          | ✓          | ✗          |
| 6 App Check               | enforced    | monitoring | monitoring | monitoring | monitoring | monitoring |
| 6b Premium secrets        | ✗           | ✓          | ✗          | ✓          | ✓          | ✓          |
| 6c Anonymous sign-in      | ✗           | ✓          | n/a        | ✓          | ✓          | ✓          |
| 6d Discord bot            | ✓           | ✗          | n/a        | ✗          | ✗          | ✗          |
| 6e Firestore triggers     | ✓           | ✗          | n/a        | ✗          | ✗          | ✗          |
