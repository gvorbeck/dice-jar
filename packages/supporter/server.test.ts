import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { supporterFunctions } from './server';

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;
const DELETE = Symbol('delete');

// An in-memory stand-in for the Admin SDK: path → data. `create` refuses a path that exists, as Firestore does.
const docs = new Map<string, Record<string, unknown>>();
const ref = (path: string) => ({
  get: async () => ({ exists: docs.has(path), data: () => docs.get(path) }),
  create: async (d: Record<string, unknown>) => {
    if (docs.has(path)) throw new Error('ALREADY_EXISTS');
    docs.set(path, d);
  },
  update: async (d: Record<string, unknown>) => {
    if (!docs.has(path)) throw new Error('NOT_FOUND');
    const next = { ...docs.get(path), ...d };
    for (const [k, v] of Object.entries(next)) if (v === DELETE) delete next[k];
    docs.set(path, next);
  },
  delete: async () => void docs.delete(path),
});
// Stand-ins for the Functions SDK: `onCall` hands back the handler, so a test calls it as the browser would.
class HttpsError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
const options: unknown[] = [];
const token = { value: () => 'tok' };
const OWNER = 'owner-cheat-0123456789abcdef';
const owner = { value: () => OWNER };
type Data = { gameId?: unknown; key?: unknown } | undefined;
type Handler = (req: { data: Data }) => Promise<unknown>;
const sdk = { onCall: (o: unknown, h: Handler) => (options.push(o), h), HttpsError, token, owner };
// The Functions, called with the data the browser sends.
const build = (paths: Parameters<typeof supporterFunctions>[1], ownerCode = owner) => {
  const f = supporterFunctions({ ...sdk, owner: ownerCode }, paths);
  return {
    activate: (data: Data) => f.supporterActivate({ data }),
    revoke: (data: Data) => f.supporterRevoke({ data }),
    refresh: (data: Data) => f.supporterRefresh({ data }),
  };
};
// Reads and writes at once, so a transaction here is the work done in order; a test makes the race by acting before the transaction starts.
const transaction: Parameters<typeof supporterFunctions>[1]['transaction'] = (fn) =>
  fn({ get: ((x: { get(): unknown }) => x.get()) as never, update: (d, data) => void d.update(data) });
const paths: Parameters<typeof supporterFunctions>[1] = {
  game: (g) => ref(`games/${g}`),
  unlock: (k) => ref(`unlocks/${k}`),
  transaction,
  unlocks: {
    where: (_field, _op, gameId) => ({
      limit: () => ({
        get: async () => ({
          docs: [...docs].filter(([p, d]) => p.startsWith('unlocks/') && d['gameId'] === gameId).map(([p]) => ({ id: p.slice(8) })),
        }),
      }),
    }),
  },
  deleteField: DELETE,
};
const store = build(paths);
const made = [...options];

// Polar's answers, by key string (validate) or key ID (get). Anything else is a 404, as Polar answers for an unknown, revoked or disabled key.
const keys = new Map<string, { id: string; status: string }>();
const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
  const asked = init.method === 'POST' ? (JSON.parse(init.body as string) as { key: string }).key : url.split('/').pop()!;
  const k = keys.get(asked) ?? [...keys.values()].find((v) => v.id === asked);
  return k ? new Response(JSON.stringify(k), { status: 200 }) : new Response('{}', { status: 404 });
});

const fails = (p: Promise<unknown>, code: string) => expect(p).rejects.toMatchObject({ code });

beforeEach(() => {
  docs.clear();
  keys.clear();
  docs.set('games/g1', { createdAt: 1, schemaVersion: 1 });
  docs.set('games/g2', { createdAt: 1, schemaVersion: 1 });
  keys.set('CODE-A', { id: 'kA', status: 'granted' });
  keys.set('CODE-B', { id: 'kB', status: 'granted' });
  vi.useFakeTimers({ now: NOW });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchMock.mockClear();
});

describe('activate', () => {
  it('ties the code to the game and gives the game a one-day lease', async () => {
    await expect(store.activate({ gameId: 'g1', key: ' CODE-A ' })).resolves.toEqual({ until: NOW + DAY });
    expect(docs.get('unlocks/kA')).toEqual({ gameId: 'g1' });
    expect(docs.get('games/g1')?.['supporterUntil']).toBe(NOW + DAY);
  });
  it('asks Polar with the token, the organization and the trimmed code', async () => {
    await store.activate({ gameId: 'g1', key: ' CODE-A ' });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.polar.sh/v1/license-keys/validate');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok' });
    expect(JSON.parse(init.body as string)).toEqual({ key: 'CODE-A', organization_id: 'f954a6ba-962e-441c-b0b5-9799cd6c170e' });
  });
  it('works again on the same game, for example after a retry', async () => {
    await store.activate({ gameId: 'g1', key: 'CODE-A' });
    await expect(store.activate({ gameId: 'g1', key: 'CODE-A' })).resolves.toEqual({ until: NOW + DAY });
  });
  it('refuses a code in use on another game', async () => {
    await store.activate({ gameId: 'g1', key: 'CODE-A' });
    await fails(store.activate({ gameId: 'g2', key: 'CODE-A' }), 'already-exists');
    expect(docs.get('games/g2')?.['supporterUntil']).toBeUndefined();
  });
  it('refuses a second code on a game that already has one', async () => {
    await store.activate({ gameId: 'g1', key: 'CODE-A' });
    await fails(store.activate({ gameId: 'g1', key: 'CODE-B' }), 'already-exists');
    expect(docs.has('unlocks/kB')).toBe(false);
  });
  it('replaces a code whose subscription ended, which nobody can revoke', async () => {
    await store.activate({ gameId: 'g1', key: 'CODE-A' });
    keys.set('CODE-A', { id: 'kA', status: 'revoked' });
    await expect(store.activate({ gameId: 'g1', key: 'CODE-B' })).resolves.toEqual({ until: NOW + DAY });
    expect(docs.has('unlocks/kA')).toBe(false);
    expect(docs.get('unlocks/kB')).toEqual({ gameId: 'g1' });
  });
  it('refuses a code Polar does not know, or one whose subscription ended', async () => {
    await fails(store.activate({ gameId: 'g1', key: 'NOPE' }), 'not-found');
    keys.set('OLD', { id: 'kOld', status: 'revoked' });
    await fails(store.activate({ gameId: 'g1', key: 'OLD' }), 'not-found');
    expect(docs.has('unlocks/kOld')).toBe(false);
  });
  it('refuses a game that does not exist, before it asks Polar', async () => {
    await fails(store.activate({ gameId: 'nope', key: 'CODE-A' }), 'not-found');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('refuses bad input before it asks Polar', async () => {
    await fails(store.activate({ gameId: 'Bad ID!', key: 'CODE-A' }), 'invalid-argument');
    await fails(store.activate({ gameId: 'g1', key: 7 }), 'invalid-argument');
    await fails(store.activate({ gameId: 'g1', key: '  ' }), 'invalid-argument');
    await fails(store.activate({ gameId: 'g1', key: 'x'.repeat(201) }), 'invalid-argument');
    await fails(store.activate(undefined), 'invalid-argument');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('says Polar is unavailable when it is down or busy', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 500 }));
    await fails(store.activate({ gameId: 'g1', key: 'CODE-A' }), 'unavailable');
    fetchMock.mockResolvedValueOnce(new Response('', { status: 429 }));
    await fails(store.activate({ gameId: 'g1', key: 'CODE-A' }), 'unavailable');
  });
  it('fails as a plain error, which the Function logs, when Polar refuses the token', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 401 }));
    const e = await store.activate({ gameId: 'g1', key: 'CODE-A' }).catch((x: unknown) => x);
    expect(e).not.toBeInstanceOf(HttpsError);
    expect(e).toEqual(new Error('Polar answered 401'));
  });
  it('passes on a Firestore failure that is not a taken code', async () => {
    const broken = build({
      game: (g) => ref(`games/${g}`),
      unlock: () => ({ ...ref('unlocks/x'), create: () => Promise.reject(new Error('DEADLINE_EXCEEDED')) }),
      unlocks: { where: () => ({ limit: () => ({ get: async () => ({ docs: [] }) }) }) },
      transaction,
      deleteField: DELETE,
    });
    await expect(broken.activate({ gameId: 'g1', key: 'CODE-A' })).rejects.toThrow('DEADLINE_EXCEEDED');
  });
});

describe('revoke', () => {
  beforeEach(() => store.activate({ gameId: 'g1', key: 'CODE-A' }));

  it('ends premium on the game and frees the code', async () => {
    await expect(store.revoke({ gameId: 'g1', key: 'CODE-A' })).resolves.toEqual({ until: null });
    expect(docs.has('unlocks/kA')).toBe(false);
    expect(docs.get('games/g1')).not.toHaveProperty('supporterUntil');
    await expect(store.activate({ gameId: 'g2', key: 'CODE-A' })).resolves.toEqual({ until: NOW + DAY });
  });
  it('still works after the supporter rotates the code in Polar', async () => {
    keys.delete('CODE-A');
    keys.set('CODE-A2', { id: 'kA', status: 'granted' });
    await expect(store.revoke({ gameId: 'g1', key: 'CODE-A2' })).resolves.toEqual({ until: null });
  });
  it('refuses a code that is not in use on this game', async () => {
    await fails(store.revoke({ gameId: 'g1', key: 'CODE-B' }), 'not-found');
    await fails(store.revoke({ gameId: 'g2', key: 'CODE-A' }), 'not-found');
    expect(docs.get('unlocks/kA')).toEqual({ gameId: 'g1' });
  });
  it('refuses a code Polar does not know', async () => {
    await fails(store.revoke({ gameId: 'g1', key: 'NOPE' }), 'not-found');
  });
});

describe('refresh', () => {
  it('moves the lease one day past now while the code is still granted', async () => {
    await store.activate({ gameId: 'g1', key: 'CODE-A' });
    vi.setSystemTime(NOW + 2 * DAY);
    await expect(store.refresh({ gameId: 'g1' })).resolves.toEqual({ until: NOW + 3 * DAY });
    expect(fetchMock.mock.calls.at(-1)![0]).toMatch(/\/v1\/license-keys\/kA$/);
  });
  it('ends premium once the subscription has ended, and keeps the code tied to the game', async () => {
    await store.activate({ gameId: 'g1', key: 'CODE-A' });
    keys.set('CODE-A', { id: 'kA', status: 'revoked' });
    await expect(store.refresh({ gameId: 'g1' })).resolves.toEqual({ until: null });
    expect(docs.get('games/g1')).not.toHaveProperty('supporterUntil');
    expect(docs.get('unlocks/kA')).toEqual({ gameId: 'g1' });
  });
  it('ends premium on a game with no code, without asking Polar', async () => {
    docs.set('games/g2', { createdAt: 1, schemaVersion: 1, supporterUntil: NOW });
    await expect(store.refresh({ gameId: 'g2' })).resolves.toEqual({ until: null });
    expect(docs.get('games/g2')).not.toHaveProperty('supporterUntil');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('refuses a game that does not exist', async () => {
    await fails(store.refresh({ gameId: 'nope' }), 'not-found');
  });
  it('leaves a new code alone when it is activated while Polar answers about the old one', async () => {
    await store.activate({ gameId: 'g1', key: 'CODE-A' });
    keys.set('CODE-A', { id: 'kA', status: 'revoked' });
    fetchMock.mockImplementationOnce(async () => {
      vi.setSystemTime(NOW + DAY);
      await store.activate({ gameId: 'g1', key: 'CODE-B' });
      return new Response('{}', { status: 404 });
    });
    await expect(store.refresh({ gameId: 'g1' })).resolves.toEqual({ until: NOW + 2 * DAY });
    expect(docs.get('games/g1')?.['supporterUntil']).toBe(NOW + 2 * DAY);
  });
  it('does not renew a code that is revoked while Polar answers', async () => {
    await store.activate({ gameId: 'g1', key: 'CODE-A' });
    fetchMock.mockImplementationOnce(async () => {
      await store.revoke({ gameId: 'g1', key: 'CODE-A' });
      return new Response(JSON.stringify({ id: 'kA', status: 'granted' }), { status: 200 });
    });
    await expect(store.refresh({ gameId: 'g1' })).resolves.toEqual({ until: null });
    expect(docs.get('games/g1')).not.toHaveProperty('supporterUntil');
  });
});

// The owner unlocks, whatever their IDs: an ID carries a hash of the secret.
const ownerUnlocks = () => [...docs].filter(([p]) => p.startsWith('unlocks/owner-')).map(([, d]) => d);

describe('owner code', () => {
  it('turns premium on for any number of games, without asking Polar', async () => {
    await expect(store.activate({ gameId: 'g1', key: ` ${OWNER} ` })).resolves.toEqual({ until: NOW + DAY });
    await expect(store.activate({ gameId: 'g2', key: OWNER })).resolves.toEqual({ until: NOW + DAY });
    expect(ownerUnlocks()).toEqual([{ gameId: 'g1' }, { gameId: 'g2' }]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('keeps premium on at each refresh, without asking Polar', async () => {
    await store.activate({ gameId: 'g1', key: OWNER });
    vi.setSystemTime(NOW + 30 * DAY);
    await expect(store.refresh({ gameId: 'g1' })).resolves.toEqual({ until: NOW + 31 * DAY });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('turns premium off again with the same code', async () => {
    await store.activate({ gameId: 'g1', key: OWNER });
    await expect(store.revoke({ gameId: 'g1', key: OWNER })).resolves.toEqual({ until: null });
    expect(ownerUnlocks()).toEqual([]);
    expect(docs.get('games/g1')).not.toHaveProperty('supporterUntil');
    await fails(store.revoke({ gameId: 'g2', key: OWNER }), 'not-found');
  });
  it('counts as premium a supporter code cannot replace, and leaves a live supporter code in place', async () => {
    await store.activate({ gameId: 'g1', key: OWNER });
    await fails(store.activate({ gameId: 'g1', key: 'CODE-A' }), 'already-exists');
    expect(ownerUnlocks()).toEqual([{ gameId: 'g1' }]);
    await store.activate({ gameId: 'g2', key: 'CODE-B' });
    await fails(store.activate({ gameId: 'g2', key: OWNER }), 'already-exists');
  });
  it('is off while the secret is too short to keep secret, so a guess goes to Polar', async () => {
    const weak = build(
      {
        game: (g) => ref(`games/${g}`),
        unlock: (k) => ref(`unlocks/${k}`),
        unlocks: { where: () => ({ limit: () => ({ get: async () => ({ docs: [] }) }) }) },
        transaction,
        deleteField: DELETE,
      },
      { value: () => 'short' },
    );
    await fails(weak.activate({ gameId: 'g1', key: 'short' }), 'not-found');
    expect(ownerUnlocks()).toEqual([]);
  });
  it('matches a secret stored with a trailing newline', async () => {
    const piped = build(paths, { value: () => `${OWNER}\n` });
    await expect(piped.activate({ gameId: 'g1', key: OWNER })).resolves.toEqual({ until: NOW + DAY });
  });
  it('ends premium at the next refresh for every game on an old code, once the secret changes', async () => {
    await store.activate({ gameId: 'g1', key: OWNER });
    const rotated = build(paths, { value: () => 'a-brand-new-owner-code-9876543210' });
    await expect(rotated.refresh({ gameId: 'g1' })).resolves.toEqual({ until: null });
    expect(fetchMock).not.toHaveBeenCalled();
    await fails(rotated.activate({ gameId: 'g1', key: OWNER }), 'not-found'); // an old code is now just an unknown one, so Polar refuses it
    await expect(rotated.activate({ gameId: 'g1', key: 'a-brand-new-owner-code-9876543210' })).resolves.toEqual({ until: NOW + DAY });
    expect(ownerUnlocks()).toEqual([{ gameId: 'g1' }]);
  });
});

describe('supporterFunctions', () => {
  it('makes three callables that need App Check and the token, in the region the browser calls', () => {
    expect(made).toHaveLength(3);
    for (const o of made) expect(o).toEqual({ region: 'us-east1', enforceAppCheck: true, secrets: [token, owner], maxInstances: 5 });
  });
  it('gives the player the message of a refusal, as an HttpsError with its code', async () => {
    const e = await store.activate({ gameId: 'g1', key: 'NOPE' }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(HttpsError);
    expect(e).toMatchObject({ code: 'not-found', message: 'That code is not valid, or its subscription has ended.' });
  });
});
