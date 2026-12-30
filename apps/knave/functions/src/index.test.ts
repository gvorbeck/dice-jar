import { beforeEach, describe, expect, it, vi } from 'vitest';

const { billing, bot, channel, state } = vi.hoisted(() => ({
  billing: { getProjectBillingInfo: vi.fn(), updateProjectBillingInfo: vi.fn() },
  bot: { handle: vi.fn() },
  channel: { post: vi.fn() },
  state: {
    renew: undefined as unknown,
    deps: undefined as unknown,
    config: undefined as unknown,
    handler: undefined as undefined | ((e: unknown) => Promise<void>),
    sdk: undefined as unknown,
    paths: undefined as unknown,
    seats: undefined as unknown,
  },
}));
vi.mock('firebase-functions/v2/pubsub', () => ({
  onMessagePublished: (_options: unknown, handler: (e: unknown) => Promise<void>) => (state.handler = handler),
}));
vi.mock('firebase-functions/v2/https', () => ({
  onCall: Object.assign((_options: unknown, handler: unknown) => handler, { toJSON: () => 'onCall' }),
  HttpsError: 'HttpsError',
  onRequest: (_options: unknown, handler: unknown) => handler,
}));
vi.mock('firebase-functions/v2/scheduler', () => ({ onSchedule: (_options: unknown, handler: unknown) => handler }));
vi.mock('./bot.js', () => ({ gq: (deps: unknown) => ((state.deps = deps), bot.handle) }));
vi.mock('./discord.js', () => ({
  premiumRefusal: (renew: unknown) => ((state.renew = renew), 'refusal'),
  rollLine: (r: { total: number }) => `line ${r.total}`,
}));
vi.mock('firebase-functions/v2/firestore', () => ({
  onDocumentCreated: (_options: unknown, handler: unknown) => handler,
  onDocumentDeleted: (_options: unknown, handler: unknown) => handler,
}));
vi.mock('../../../../packages/discord-bot/webhook', () => ({
  discordChannel: (config: unknown) => {
    state.config = config;
    return { panel: 'panel', post: channel.post, connected: 'connected' };
  },
}));
vi.mock('../../../../packages/discord-bot/bot', () => ({
  endpoint: (publicKey: () => string, handle: unknown) => ({ key: publicKey(), handle }),
  keepWarm: async (region: string, projectId: string) => `warm ${region} ${projectId}`,
}));
vi.mock('firebase-functions/params', () => ({
  projectID: { value: () => 'proj' },
  defineSecret: (name: string) => Object.assign(new String(`secret:${name}`), { value: () => 'v' }),
  defineString: () => ({ value: () => 'key' }),
}));
vi.mock('firebase-admin/app', () => ({ initializeApp: vi.fn() }));
vi.mock('firebase-admin/firestore', () => ({
  getFirestore: () => ({
    doc: (p: string) => p,
    collection: (p: string) => Object.assign(new String(p), { select: () => `ids of ${p}` }),
    runTransaction: (fn: (t: string) => unknown) => fn('tx'),
  }),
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
vi.mock('../../../../packages/supporter/seats', () => ({
  SEATS: {},
  seatCounter: (paths: unknown) => {
    state.seats = paths;
    return { made: (c: object) => ['made', c], gone: (c: object) => ['gone', c] };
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
      String(paths.members('g1')),
      String(paths.unlocks),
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

describe('the count of characters', () => {
  it('reads the characters of the game, keeps the count beside the games, and runs when one is made or deleted', async () => {
    const paths = state.seats as { [name in 'characters' | 'seats']: (g: string) => unknown } & {
      transaction: (fn: (t: unknown) => unknown) => unknown;
    };
    expect([paths.characters('g1'), paths.seats('g1'), paths.transaction((t) => t)]).toEqual([
      'ids of games/g1/characters',
      'seats/g1',
      'tx',
    ]);
    const run = (f: unknown) => (f as (e: object) => unknown)({ params: { gameId: 'g1', id: 'c1' } });
    expect(run(fns.characterMade)).toEqual(['made', { gameId: 'g1', id: 'c1' }]);
    expect(run(fns.characterGone)).toEqual(['gone', { gameId: 'g1', id: 'c1' }]);
  });
});

describe('discordBot', () => {
  it('serves the bot with the app’s public key, renews premium through the shared code, and is kept warm', async () => {
    expect(fns.discordBot).toEqual({ key: 'key', handle: bot.handle });
    await expect((state.renew as (g: string) => Promise<unknown>)('g1')).resolves.toBe('renewed g1');
    await expect((fns.keepBotWarm as unknown as () => Promise<unknown>)()).resolves.toBe('warm us-east1 proj');
  });
});

describe('Discord channel', () => {
  it('serves the panel, and posts the rolls that the bot has not already answered', async () => {
    expect(fns.discordWebhook).toBe('panel');
    expect(state.deps).toEqual({ refusal: 'refusal', connected: 'connected' });
    const config = state.config as { secret: (g: string) => unknown; hello: (g: string) => string; warn: (m: string, d: object) => void };
    expect(config.secret('g1')).toBe('gameSecrets/g1');
    expect(config.hello('g1')).toContain('`g1`');
    config.warn('w', {});
    const post = fns.rollToDiscord as unknown as (e: unknown) => Promise<void>;
    const event = (roll: object | undefined) => ({ params: { gameId: 'g1' }, data: roll && { data: () => roll } });
    await post(event(undefined));
    await post(event({ total: 1, answered: true }));
    expect(channel.post).not.toHaveBeenCalled();
    await post(event({ total: 2 }));
    expect(channel.post).toHaveBeenCalledWith('g1', 'line 2');
  });
});
