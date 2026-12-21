import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineSecret, projectID } from 'firebase-functions/params';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { overBudget, type BudgetAlert } from '../../../../packages/budget/index';
import { supporterFunctions } from '../../../../packages/supporter/server';

initializeApp();
const db = getFirestore();

// Same handler as knave's and delta-green's: Functions can't bundle shared packages, so only the pure check (`overBudget`) is shared, and the SDK calls stay per app.
/**
 * Kill switch: the $5 budget publishes to `budget-alerts`. Once actual cost reaches the budget,
 * unlink the billing account, which stops everything that costs money (and takes the site down).
 * To bring the site back, see "If the site was shut off for going over budget" in the README.
 */
export const budgetKillSwitch = onMessagePublished<BudgetAlert>(
  { topic: 'budget-alerts', region: 'us-east1', maxInstances: 1 },
  async (event) => {
    const alert = event.data.message.json;
    if (!overBudget(alert)) return;

    const { CloudBillingClient } = await import('@google-cloud/billing');
    const billing = new CloudBillingClient();
    const name = `projects/${projectID.value()}`;
    const [info] = await billing.getProjectBillingInfo({ name });
    if (!info.billingEnabled) return; // already off; Google keeps sending alerts for the rest of the month

    await billing.updateProjectBillingInfo({ name, projectBillingInfo: { billingAccountName: '' } });
    logger.warn('Budget reached: billing disabled', { cost: alert.costAmount, budget: alert.budgetAmount });
  },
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
