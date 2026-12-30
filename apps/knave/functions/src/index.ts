import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineSecret, defineString, projectID } from 'firebase-functions/params';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { onDocumentCreated, onDocumentDeleted } from 'firebase-functions/v2/firestore';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { shutOffOverBudget, type BudgetAlert } from '../../../../packages/budget/index';
import { SEATS, seatCounter } from '../../../../packages/supporter/seats';
import { REGION, refreshPremium, supporterFunctions } from '../../../../packages/supporter/server';
import { endpoint, keepWarm } from '../../../../packages/discord-bot/bot';
import { discordChannel } from '../../../../packages/discord-bot/webhook';
import { gq } from './bot.js';
import { premiumRefusal, rollLine, type Roll } from './discord.js';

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

// The limit of a free game: made in packages/supporter/seats.ts, enforced by firestore.rules.
const seats = seatCounter({
  characters: (g) => db.collection(`games/${g}/characters`).select(),
  seats: (g) => db.doc(`seats/${g}`),
  transaction: (fn) => db.runTransaction(fn),
});
export const characterMade = onDocumentCreated(SEATS, ({ params }) => seats.made(params));
export const characterGone = onDocumentDeleted(SEATS, ({ params }) => seats.gone(params));

// Empty (.env.glyph-quest) until the owner registers a Discord application: the bot then refuses every request. The deploy needs the
// entry even when empty, because it cannot ask.
const discordPublicKey = defineString('DISCORD_PUBLIC_KEY', {
  default: '',
  description: 'Discord app public key (Developer Portal → General Information → Public Key)',
});
const refusal = premiumRefusal((gameId) => refreshPremium(paths, gameId, token.value(), owner.value()));

// The game page's Discord section and the posts to its channel (packages/discord-bot/webhook.ts). Premium only, like the bot.
const channel = discordChannel({
  game: paths.game,
  member: paths.member,
  secret: (g) => db.doc(`gameSecrets/${g}`),
  hello: (g) => `Connected to Glyph Quest game \`${g}\`. Rolls from this game will post here.`,
  refusal,
  deleteField: FieldValue.delete(),
  HttpsError,
  warn: (message, data) => logger.warn(message, data),
});
export const discordWebhook = onCall(
  { region: REGION, enforceAppCheck: true, secrets: [token, owner], maxInstances: 5, timeoutSeconds: 20 },
  channel.panel,
);
// A Firestore trigger runs with the database, which is in nam5.
export const rollToDiscord = onDocumentCreated(
  { document: 'games/{gameId}/rolls/{rollId}', region: 'us-central1', secrets: [token, owner], maxInstances: 5, timeoutSeconds: 20 },
  async (event) => {
    const roll = event.data?.data() as (Roll & { answered?: boolean }) | undefined;
    if (roll && !roll.answered) await channel.post(event.params.gameId, rollLine(roll));
  },
);
const handle = gq({ refusal, connected: channel.connected });

/** Discord's Interactions Endpoint for /gq (bot.ts). Only requests signed with the app's key get through. */
export const discordBot = onRequest(
  { invoker: 'public', region: REGION, secrets: [token, owner], maxInstances: 5, timeoutSeconds: 10 },
  endpoint(
    () => discordPublicKey.value(),
    handle,
    (message, error) => logger.error(message, error),
  ),
);

/** Keeps one instance warm (see keepWarm). */
export const keepBotWarm = onSchedule({ schedule: 'every 5 minutes', region: REGION, retryCount: 0, maxInstances: 1 }, () =>
  keepWarm(REGION, projectID.value()),
);
