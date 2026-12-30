import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineSecret, projectID } from 'firebase-functions/params';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentCreated, onDocumentDeleted } from 'firebase-functions/v2/firestore';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { shutOffOverBudget, type BudgetAlert } from '../../../../packages/budget/index';
import { SEATS, seatCounter } from '../../../../packages/supporter/seats';
import { supporterFunctions } from '../../../../packages/supporter/server';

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

// Premium: the Functions are made in packages/supporter/server.ts. The app gives its SDK parts, its Polar token and its paths.
export const { supporterActivate, supporterRevoke, supporterRefresh, gameLock, gameUnlock, gameLockReset } = supporterFunctions(
  { onCall, HttpsError, token: defineSecret('POLAR_TOKEN'), owner: defineSecret('OWNER_CODE') },
  {
    game: (g) => db.doc(`games/${g}`),
    unlock: (k) => db.doc(`unlocks/${k}`),
    lock: (g) => db.doc(`locks/${g}`),
    member: (g, uid) => db.doc(`games/${g}/members/${uid}`),
    members: (g) => db.collection(`games/${g}/members`),
    unlocks: db.collection('unlocks'),
    transaction: (fn) => db.runTransaction(fn),
    deleteField: FieldValue.delete(),
  },
);

// The limit of a free game: made in packages/supporter/seats.ts, enforced by firestore.rules.
const seats = seatCounter({
  characters: (g) => db.collection(`games/${g}/characters`).select(),
  seats: (g) => db.doc(`seats/${g}`),
  transaction: (fn) => db.runTransaction(fn),
});
export const characterMade = onDocumentCreated(SEATS, ({ params }) => seats.made(params));
export const characterGone = onDocumentDeleted(SEATS, ({ params }) => seats.gone(params));
