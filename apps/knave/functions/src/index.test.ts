import { beforeEach, describe, expect, it, vi } from 'vitest';

const { billing, bot, state } = vi.hoisted(() => ({
  billing: { getProjectBillingInfo: vi.fn(), updateProjectBillingInfo: vi.fn() },
  bot: { handle: vi.fn() },
  state: {
    renew: undefined as unknown,
    handler: undefined as undefined | ((e: unknown) => Promise<void>),
    sdk: undefined as unknown,
    paths: undefined as unknown,
  },
}));
vi.mock('firebase-functions/v2/pubsub', () => ({
  onMessagePublished: (_options: unknown, handler: (e: unknown) => Promise<void>) => (state.handler = handler),
}));
vi.mock('firebase-functions/v2/https', () => ({
  onCall: 'onCall',
  HttpsError: 'HttpsError',
  onRequest: (_options: unknown, handler: unknown) => handler,
}));
vi.mock('firebase-functions/v2/scheduler', () => ({ onSchedule: (_options: unknown, handler: unknown) => handler }));
vi.mock('./bot.js', () => ({ gq: (renew: unknown) => ((state.renew = renew), bot.handle) }));
vi.mock('../../../../packages/discord-bot/discord', () => ({ verifyDiscord: (_key: string, signature: string) => signature === 'good' }));
vi.mock('../../../../packages/discord-bot/bot', () => ({ privately: (content: string) => ({ content }) }));
vi.mock('firebase-functions/params', () => ({
  projectID: { value: () => 'proj' },
  defineSecret: (name: string) => Object.assign(new String(`secret:${name}`), { value: () => 'v' }),
  defineString: () => ({ value: () => 'key' }),
}));
vi.mock('firebase-admin/app', () => ({ initializeApp: vi.fn() }));
vi.mock('firebase-admin/firestore', () => ({
  getFirestore: () => ({ doc: (p: string) => p, collection: (p: string) => p, runTransaction: (fn: (t: string) => unknown) => fn('tx') }),
  FieldValue: { delete: () => 'DELETE' },
}));
vi.mock('../../../../packages/supporter/server', () => ({
  REGION: 'us-east1',
  refreshPremium: async (_paths: unknown, gameId: string) => `renewed ${gameId}`,
  supporterFunctions: (sdk: unknown, paths: unknown) => {
    Object.assign(state, { sdk, paths });
    return { supporterActivate: 'a', supporterRevoke: 'r', supporterRefresh: 'f', gameLock: 'l', gameUnlock: 'u', gameLockReset: 'x' };
  },
}));
vi.mock('firebase-functions', () => ({ logger: { warn: vi.fn(), error: vi.fn() } }));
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
    expect(JSON.parse(JSON.stringify(state.sdk, (_k, v) => (v instanceof String ? String(v) : v)))).toEqual({
      onCall: 'onCall',
      HttpsError: 'HttpsError',
      token: 'secret:POLAR_TOKEN',
      owner: 'secret:OWNER_CODE',
    });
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

describe('discordBot', () => {
  const call = async (method: string, signature: string) => {
    const res = { code: 200, body: undefined as unknown, status: vi.fn(), end: vi.fn(), send: vi.fn(), json: vi.fn() };
    res.status.mockImplementation((code: number) => ((res.code = code), res));
    res.json.mockImplementation((body: unknown) => (res.body = body));
    const req = {
      method,
      get: (h: string) => (h === 'X-Signature-Ed25519' ? signature : '1'),
      rawBody: Buffer.from('{}'),
      body: { type: 1 },
    };
    await (fns.discordBot as unknown as (q: unknown, s: unknown) => Promise<void>)(req, res);
    return res;
  };

  it('answers only signed posts', async () => {
    bot.handle.mockResolvedValue({ type: 1 });
    expect((await call('GET', 'good')).code).toBe(405);
    expect((await call('POST', 'bad')).code).toBe(401);
    expect((await call('POST', 'good')).body).toEqual({ type: 1 });
  });
  it('tells the player when a command fails', async () => {
    bot.handle.mockRejectedValue(new Error('boom'));
    expect((await call('POST', 'good')).body).toEqual({ content: 'Something went wrong. Try again.' });
  });
  it('renews premium through the shared code, and is kept warm', async () => {
    await expect((state.renew as (g: string) => Promise<unknown>)('g1')).resolves.toBe('renewed g1');
    const fetched = vi.fn(async () => new Response());
    vi.stubGlobal('fetch', fetched);
    await (fns.keepBotWarm as unknown as () => Promise<void>)();
    expect(fetched).toHaveBeenCalledWith('https://us-east1-proj.cloudfunctions.net/discordBot', expect.anything());
    vi.unstubAllGlobals();
  });
});
