import { beforeEach, describe, expect, it, vi } from 'vitest';

type Callable = (req: { data: unknown }) => Promise<unknown>;
const { billing, state, store } = vi.hoisted(() => ({
  billing: { getProjectBillingInfo: vi.fn(), updateProjectBillingInfo: vi.fn() },
  state: { handler: undefined as undefined | ((e: unknown) => Promise<void>), callables: [] as { options: unknown; handler: Callable }[] },
  store: { activate: vi.fn(), revoke: vi.fn(), refresh: vi.fn() },
}));
vi.mock('firebase-functions/v2/pubsub', () => ({
  onMessagePublished: (_options: unknown, handler: (e: unknown) => Promise<void>) => (state.handler = handler),
}));
vi.mock('firebase-functions/v2/https', () => ({
  onCall: (options: unknown, handler: Callable) => (state.callables.push({ options, handler }), handler),
  HttpsError: class extends Error {
    constructor(
      readonly code: string,
      message: string,
    ) {
      super(message);
    }
  },
}));
vi.mock('firebase-functions/params', () => ({ projectID: { value: () => 'proj' }, defineSecret: () => ({ value: () => 'tok' }) }));
vi.mock('firebase-admin/app', () => ({ initializeApp: vi.fn() }));
vi.mock('firebase-admin/firestore', () => ({
  getFirestore: () => ({ doc: (p: string) => p, collection: (p: string) => p }),
  FieldValue: { delete: () => 'DELETE' },
}));
vi.mock('../../../../packages/supporter/server', async (actual) => ({
  ...(await actual<typeof import('../../../../packages/supporter/server')>()),
  supporterStore: (paths: unknown) => ((state as { paths?: unknown }).paths = paths) && store,
}));
vi.mock('firebase-functions', () => ({ logger: { warn: vi.fn() } }));
vi.mock('@google-cloud/billing', () => ({
  CloudBillingClient: class {
    getProjectBillingInfo = billing.getProjectBillingInfo;
    updateProjectBillingInfo = billing.updateProjectBillingInfo;
  },
}));
const { SupporterError } = await import('../../../../packages/supporter/server');
const fns = await import('./index.js');

const alert = (costAmount: unknown, budgetAmount: unknown) => ({ data: { message: { json: { costAmount, budgetAmount } } } });

describe('budgetKillSwitch', () => {
  beforeEach(() => vi.clearAllMocks());

  it('does nothing under the budget, without even asking Google', async () => {
    await state.handler!(alert(4.5, 5));
    expect(billing.getProjectBillingInfo).not.toHaveBeenCalled();
  });
  it('unlinks the billing account once the budget is reached', async () => {
    billing.getProjectBillingInfo.mockResolvedValue([{ billingEnabled: true }]);
    await state.handler!(alert(5, 5));
    expect(billing.updateProjectBillingInfo).toHaveBeenCalledWith({
      name: 'projects/proj',
      projectBillingInfo: { billingAccountName: '' },
    });
  });
  it('leaves billing alone when it is already off', async () => {
    billing.getProjectBillingInfo.mockResolvedValue([{ billingEnabled: false }]);
    await state.handler!(alert(9, 5));
    expect(billing.updateProjectBillingInfo).not.toHaveBeenCalled();
  });
});

describe('premium Functions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('pass the app paths to the shared store', () => {
    const paths = (
      state as { paths?: { game: (g: string) => unknown; unlock: (k: string) => unknown; unlocks: unknown; deleteField: unknown } }
    ).paths!;
    expect([paths.game('g1'), paths.unlock('k1'), paths.unlocks, paths.deleteField]).toEqual([
      'games/g1',
      'unlocks/k1',
      'unlocks',
      'DELETE',
    ]);
  });
  it('require App Check and the Polar token, in the region the browser calls', () => {
    expect(state.callables).toHaveLength(3);
    for (const c of state.callables)
      expect(c.options).toMatchObject({ region: 'us-east1', enforceAppCheck: true, secrets: [expect.anything()] });
  });
  it('run the shared bodies with the data and the token', async () => {
    store.activate.mockResolvedValue({ until: 5 });
    store.revoke.mockResolvedValue({ until: null });
    store.refresh.mockResolvedValue({ until: 6 });
    const data = { gameId: 'g1', key: 'K' };
    await expect((fns.supporterActivate as unknown as Callable)({ data })).resolves.toEqual({ until: 5 });
    await expect((fns.supporterRevoke as unknown as Callable)({ data })).resolves.toEqual({ until: null });
    await expect((fns.supporterRefresh as unknown as Callable)({ data })).resolves.toEqual({ until: 6 });
    for (const f of [store.activate, store.revoke, store.refresh]) expect(f).toHaveBeenCalledWith(data, 'tok');
  });
  it('turn a SupporterError into an HttpsError with the same code and message, and pass on anything else', async () => {
    store.activate.mockRejectedValueOnce(new SupporterError('already-exists', 'In use.'));
    await expect((fns.supporterActivate as unknown as Callable)({ data: {} })).rejects.toMatchObject({
      code: 'already-exists',
      message: 'In use.',
    });
    const boom = new Error('boom');
    store.activate.mockRejectedValueOnce(boom);
    await expect((fns.supporterActivate as unknown as Callable)({ data: {} })).rejects.toBe(boom);
  });
});
