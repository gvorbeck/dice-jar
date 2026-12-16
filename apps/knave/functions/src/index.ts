import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineSecret, projectID } from 'firebase-functions/params';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { overBudget, type BudgetAlert } from '../../../../packages/budget/index';
import { SupporterError, supporterStore } from '../../../../packages/supporter/server';

initializeApp();
const db = getFirestore();

// Same handler as delta-green's: Functions can't bundle shared packages, so only the pure check (`overBudget`) is shared, and the SDK calls stay per app.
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

// Premium: the bodies are shared (packages/supporter/server.ts); the app gives its paths and its Polar token.
const polarToken = defineSecret('POLAR_TOKEN');
const supporter = supporterStore({
  game: (g) => db.doc(`games/${g}`),
  unlock: (k) => db.doc(`unlocks/${k}`),
  unlocks: db.collection('unlocks'),
  deleteField: FieldValue.delete(),
});
type Body = (data: { gameId?: unknown; key?: unknown } | undefined, token: string) => Promise<{ until: number | null }>;
// us-east1: the region with the Functions image cleanup policy (docs/firebase-project.md, step 4).
const callable = (body: Body) =>
  onCall<{ gameId?: unknown; key?: unknown }>(
    { region: 'us-east1', enforceAppCheck: true, secrets: [polarToken], maxInstances: 5 },
    async (req) => {
      try {
        return await body(req.data, polarToken.value());
      } catch (e) {
        throw e instanceof SupporterError ? new HttpsError(e.code, e.message) : e;
      }
    },
  );
/** Turns premium on for a game with a Polar code. */
export const supporterActivate = callable(supporter.activate);
/** Turns premium off for a game and frees the code. Needs the code. */
export const supporterRevoke = callable(supporter.revoke);
/** Called by the page when the game's lease has run out: renews it while the subscription is active. */
export const supporterRefresh = callable(supporter.refresh);
