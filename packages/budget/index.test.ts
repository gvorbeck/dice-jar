import { describe, expect, it, vi } from 'vitest';
import { overBudget, shutOffOverBudget } from './index';

describe('overBudget', () => {
  it('ignores the 50% and 90% alerts', () => {
    expect(overBudget({ costAmount: 2.5, budgetAmount: 5 })).toBe(false);
    expect(overBudget({ costAmount: 4.5, budgetAmount: 5 })).toBe(false);
  });
  it('fires at and past the budget', () => {
    expect(overBudget({ costAmount: 5, budgetAmount: 5 })).toBe(true);
    expect(overBudget({ costAmount: 12.34, budgetAmount: 5 })).toBe(true);
  });
  it('never fires on a malformed or empty message', () => {
    expect(overBudget(undefined)).toBe(false);
    expect(overBudget({})).toBe(false);
    expect(overBudget({ costAmount: 'lots', budgetAmount: 5 })).toBe(false);
    expect(overBudget({ costAmount: 10, budgetAmount: 0 })).toBe(false);
  });
});

describe('shutOffOverBudget', () => {
  const setup = (billingEnabled: boolean) => {
    const billing = { getProjectBillingInfo: vi.fn().mockResolvedValue([{ billingEnabled }]), updateProjectBillingInfo: vi.fn() };
    const load = vi.fn(async () => billing);
    const warn = vi.fn();
    return { billing, load, warn, run: (cost: number) => shutOffOverBudget({ costAmount: cost, budgetAmount: 5 }, load, 'p', warn) };
  };

  it('does not load the billing client under the budget', async () => {
    const { load, run } = setup(true);
    await run(4);
    expect(load).not.toHaveBeenCalled();
  });

  it('unlinks the billing account once', async () => {
    const { billing, warn, run } = setup(true);
    await run(5);
    expect(billing.updateProjectBillingInfo).toHaveBeenCalledWith({ name: 'projects/p', projectBillingInfo: { billingAccountName: '' } });
    expect(warn).toHaveBeenCalledWith('Budget reached: billing disabled', { cost: 5, budget: 5 });
  });

  it('leaves billing that is off', async () => {
    const { billing, run } = setup(false);
    await run(5);
    expect(billing.updateProjectBillingInfo).not.toHaveBeenCalled();
  });
});
