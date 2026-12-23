// Shared by every app's budget kill switch. Functions don't bundle @dice-jar packages, so they import this file by relative path: keep it free of imports.

/** The fields we read from a Cloud Billing budget notification. Google sends one every ~30 minutes per budget. */
export interface BudgetAlert {
  costAmount?: unknown;
  budgetAmount?: unknown;
}

/** True once this month's actual cost has reached the budget. 50% and 90% alerts, and malformed messages, never shut anything off. */
export function overBudget(a: BudgetAlert | undefined): boolean {
  const cost = Number(a?.costAmount),
    budget = Number(a?.budgetAmount);
  return Number.isFinite(cost) && Number.isFinite(budget) && budget > 0 && cost >= budget;
}

/** The two calls of CloudBillingClient that the switch makes. */
interface Billing {
  getProjectBillingInfo(request: { name: string }): Promise<readonly [{ billingEnabled?: boolean | null }, ...unknown[]]>;
  updateProjectBillingInfo(request: { name: string; projectBillingInfo: { billingAccountName: string } }): Promise<unknown>;
}

/**
 * The kill switch: once actual cost reaches the budget, unlink the billing account, which stops everything that costs money.
 * The app passes its client and logger: the SDKs are installed only in each app's functions/. `load` runs only over budget,
 * so the other Functions' cold starts do not pay for the client.
 */
export async function shutOffOverBudget(
  alert: BudgetAlert | undefined,
  load: () => Promise<Billing>,
  projectId: string,
  warn: (message: string, details: object) => void,
): Promise<void> {
  if (!overBudget(alert)) return;
  const billing = await load();
  const name = `projects/${projectId}`;
  const [info] = await billing.getProjectBillingInfo({ name });
  if (!info.billingEnabled) return; // already off; Google keeps sending alerts for the rest of the month

  await billing.updateProjectBillingInfo({ name, projectBillingInfo: { billingAccountName: '' } });
  warn('Budget reached: billing disabled', { cost: alert?.costAmount, budget: alert?.budgetAmount });
}
