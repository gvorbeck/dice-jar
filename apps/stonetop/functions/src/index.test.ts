import { beforeEach, describe, expect, it, vi } from 'vitest';

const { billing, state } = vi.hoisted(() => ({
  billing: { getProjectBillingInfo: vi.fn(), updateProjectBillingInfo: vi.fn() },
  state: { handler: undefined as undefined | ((e: unknown) => Promise<void>), sdk: undefined as unknown, paths: undefined as unknown },
}));
vi.mock('firebase-functions/v2/pubsub', () => ({
  onMessagePublished: (_options: unknown, handler: (e: unknown) => Promise<void>) => (state.handler = handler),
}));
vi.mock('firebase-functions/v2/https', () => ({ onCall: 'onCall', HttpsError: 'HttpsError' }));
vi.mock('firebase-functions/params', () => ({ projectID: { value: () => 'proj' }, defineSecret: (name: string) => `secret:${name}` }));
vi.mock('firebase-admin/app', () => ({ initializeApp: vi.fn() }));
vi.mock('firebase-admin/firestore', () => ({
  getFirestore: () => ({ doc: (p: string) => p, collection: (p: string) => p, runTransaction: (fn: (t: string) => unknown) => fn('tx') }),
  FieldValue: { delete: () => 'DELETE' },
}));
vi.mock('../../../../packages/supporter/server', () => ({
  supporterFunctions: (sdk: unknown, paths: unknown) => {
    Object.assign(state, { sdk, paths });
    return { supporterActivate: 'a', supporterRevoke: 'r', supporterRefresh: 'f', gameLock: 'l', gameUnlock: 'u', gameLockReset: 'x' };
  },
}));
vi.mock('firebase-functions', () => ({ logger: { warn: vi.fn() } }));
vi.mock('@google-cloud/billing', () => ({
  CloudBillingClient: class {
    getProjectBillingInfo = billing.getProjectBillingInfo;
    updateProjectBillingInfo = billing.updateProjectBillingInfo;
  },
}));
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
  it('give the shared code the SDK, the Polar token secret and the app paths', () => {
    expect(state.sdk).toEqual({ onCall: 'onCall', HttpsError: 'HttpsError', token: 'secret:POLAR_TOKEN', owner: 'secret:OWNER_CODE' });
    const paths = state.paths as {
      game: (g: string) => unknown;
      unlock: (k: string) => unknown;
      lock: (g: string) => unknown;
      member: (g: string, uid: string) => unknown;
      members: (g: string) => unknown;
      unlocks: unknown;
      transaction: (fn: (t: unknown) => unknown) => unknown;
      deleteField: unknown;
    };
    expect([
      paths.game('g1'),
      paths.unlock('k1'),
      paths.lock('g1'),
      paths.member('g1', 'u1'),
      paths.members('g1'),
      paths.unlocks,
      paths.transaction((t) => t),
      paths.deleteField,
    ]).toEqual(['games/g1', 'unlocks/k1', 'locks/g1', 'games/g1/members/u1', 'games/g1/members', 'unlocks', 'tx', 'DELETE']);
  });
  it('export the six Functions the shared code makes', () => {
    expect([fns.supporterActivate, fns.supporterRevoke, fns.supporterRefresh, fns.gameLock, fns.gameUnlock, fns.gameLockReset]).toEqual([
      'a',
      'r',
      'f',
      'l',
      'u',
      'x',
    ]);
  });
});
