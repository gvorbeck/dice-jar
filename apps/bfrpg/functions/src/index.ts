import { logger } from 'firebase-functions';
import { projectID } from 'firebase-functions/params';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { shutOffOverBudget, type BudgetAlert } from '../../../../packages/budget/index';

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
