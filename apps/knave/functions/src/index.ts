import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineSecret, defineString, projectID } from 'firebase-functions/params';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { shutOffOverBudget, type BudgetAlert } from '../../../../packages/budget/index';
import { REGION, refreshPremium, supporterFunctions } from '../../../../packages/supporter/server';
import { privately, type Interaction } from '../../../../packages/discord-bot/bot';
import { verifyDiscord } from '../../../../packages/discord-bot/discord';
import { gq } from './bot.js';

initializeApp();
const db = getFirestore();

/**
 * Kill switch: the $5 budget publishes to `budget-alerts`. Once actual cost reaches the budget,
 * unlink the billing account, which stops everything that costs money (and takes the site down).
 * To bring the site back, see "If the site was shut off for going over budget" in the README.
 */
export const budgetKillSwitch = onMessagePublished<BudgetAlert>({ topic: 'budget-alerts', region: 'us-east1', maxInstances: 1 }, (event) =>
  shutOffOverBudget(
    event.data.message.json,
    async () => new (await import('@google-cloud/billing')).CloudBillingClient(),
    projectID.value(),
    logger.warn,
  ),
);

const token = defineSecret('POLAR_TOKEN');
const owner = defineSecret('OWNER_CODE');
const paths = {
  game: (g: string) => db.doc(`games/${g}`),
  unlock: (k: string) => db.doc(`unlocks/${k}`),
  lock: (g: string) => db.doc(`locks/${g}`),
  member: (g: string, uid: string) => db.doc(`games/${g}/members/${uid}`),
  members: (g: string) => db.collection(`games/${g}/members`),
  unlocks: db.collection('unlocks'),
  transaction: <T>(fn: (t: FirebaseFirestore.Transaction) => Promise<T>) => db.runTransaction(fn),
  deleteField: FieldValue.delete(),
};

// Premium: the Functions are made in packages/supporter/server.ts. The app gives its SDK parts, its Polar token and its paths.
export const { supporterActivate, supporterRevoke, supporterRefresh, gameLock, gameUnlock, gameLockReset } = supporterFunctions(
  { onCall, HttpsError, token, owner },
  paths,
);

// Empty (.env.glyph-quest) until the owner registers a Discord application: the bot then refuses every request. The deploy needs the
// entry even when empty, because it cannot ask.
const discordPublicKey = defineString('DISCORD_PUBLIC_KEY', {
  default: '',
  description: 'Discord app public key (Developer Portal → General Information → Public Key)',
});
const handle = gq((gameId) => refreshPremium(paths, gameId, token.value(), owner.value()));

/** Discord's Interactions Endpoint for /gq (bot.ts). Only requests signed with the app's key get through. */
export const discordBot = onRequest(
  { invoker: 'public', region: REGION, secrets: [token, owner], maxInstances: 5, timeoutSeconds: 10 },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).end();
      return;
    }
    const signed = [req.get('X-Signature-Ed25519') ?? '', req.get('X-Signature-Timestamp') ?? ''] as const;
    if (!verifyDiscord(discordPublicKey.value(), ...signed, req.rawBody)) {
      res.status(401).send('Bad signature');
      return;
    }
    try {
      res.json(await handle(req.body as Interaction));
    } catch (e) {
      logger.error('discordBot failed', e);
      res.json(privately('Something went wrong. Try again.'));
    }
  },
);

/** Discord gives the bot 3 seconds, and a cold start can take longer. A ping every 5 minutes keeps one instance warm (each is a 405). */
export const keepBotWarm = onSchedule({ schedule: 'every 5 minutes', region: REGION, retryCount: 0, maxInstances: 1 }, async () => {
  await fetch(`https://${REGION}-${projectID.value()}.cloudfunctions.net/discordBot`, { signal: AbortSignal.timeout(8000) });
});
