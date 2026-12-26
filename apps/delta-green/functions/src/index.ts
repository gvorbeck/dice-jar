import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineSecret, defineString, projectID } from 'firebase-functions/params';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { shutOffOverBudget, type BudgetAlert } from '../../../../packages/budget/index';
import { handle } from './bot.js';
import { endpoint, keepWarm } from '../../../../packages/discord-bot/bot';
import { discordChannel } from '../../../../packages/discord-bot/webhook';
import { gamePath, lockPath, membersPath, secretPath } from '../../src/lib/paths';
import { lockFunctions } from '../../../../packages/supporter/server';
import { formatEntry, type Roll } from './discord.js';

// Cost caps for every Function in this project (docs/discord-plan.md, phase 0).
// us-central1 because Firestore triggers must sit with the database, which is in nam5.
setGlobalOptions({ region: 'us-central1', maxInstances: 5, timeoutSeconds: 10, memory: '256MiB' });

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

// The game password: the Functions are made in packages/supporter/server.ts. Delta Green has no premium, so any game may have one.
export const { gameLock, gameUnlock, gameLockReset } = lockFunctions(
  { onCall, HttpsError, owner: defineSecret('OWNER_CODE') },
  {
    game: (g) => db.doc(gamePath(g)),
    lock: (g) => db.doc(lockPath(g)),
    member: (g, uid) => db.doc(`${membersPath(g)}/${uid}`),
    members: (g) => db.collection(membersPath(g)),
    transaction: (fn) => db.runTransaction(fn),
    deleteField: FieldValue.delete(),
  },
);

// The game page's Discord panel and the posts to its channel (packages/discord-bot/webhook.ts).
const channel = discordChannel({
  game: (g) => db.doc(gamePath(g)),
  member: (g, uid) => db.doc(`${membersPath(g)}/${uid}`),
  secret: (g) => db.doc(secretPath(g)),
  hello: (g) => `Connected to YOURCODENA.ME game \`${g}\`. Rolls from this game will post here.`,
  deleteField: FieldValue.delete(),
  HttpsError,
  warn: (message, data) => logger.warn(message, data),
});
export const discordWebhook = onCall({ enforceAppCheck: true }, channel.panel);

/** Posts each new roll-log entry (d% tests, plain dice, damage taken) to the game's Discord channel. */
export const rollToDiscord = onDocumentCreated('games/{gameId}/rolls/{rollId}', async (event) => {
  const roll = event.data?.data() as (Roll & { answered?: boolean; testLine?: string }) | undefined;
  if (!roll || roll.answered) return; // /dg rolls with no webhook: the bot already answered in its channel
  // A SAN loss carries the SAN test that decided it, so the two post as one message in the right order.
  await channel.post(event.params.gameId, roll.testLine ? `${roll.testLine}\n${formatEntry(roll)}` : formatEntry(roll));
});

const discordPublicKey = defineString('DISCORD_PUBLIC_KEY', {
  description: 'Discord app public key (Developer Portal → General Information → Public Key)',
});

/** Discord's Interactions Endpoint for /dg (functions/src/bot.ts). Only requests signed with the app's key get through. */
export const discordBot = onRequest(
  { invoker: 'public' },
  endpoint(
    () => discordPublicKey.value(),
    handle,
    (message, error) => logger.error(message, error),
  ),
);

/** Keeps one instance warm (see keepWarm). */
export const keepBotWarm = onSchedule({ schedule: 'every 5 minutes', retryCount: 0, maxInstances: 1 }, () =>
  keepWarm('us-central1', projectID.value()),
);
