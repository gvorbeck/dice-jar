import { generateKeyPairSync, sign } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cached,
  clearCaches,
  createBot,
  endpoint,
  keepWarm,
  privately,
  reply,
  rollerName,
  updateTo,
  sessionCommands,
  shortCommands,
  type Call,
  type Db,
  type Interaction,
} from './bot';

const store = new Map<string, Record<string, unknown>>();
const snap = (path: string) => {
  const d = store.get(path);
  return { id: path.split('/').at(-1)!, exists: !!d, data: () => d, get: (f: string) => d?.[f] };
};
const ref = (path: string) => ({
  get: async () => snap(path),
  set: async (v: Record<string, unknown>) => void store.set(path, v),
  update: async (v: Record<string, unknown>) => void store.set(path, { ...store.get(path), ...v }),
  delete: async () => void store.delete(path),
});
const query = (p: string, filters: [string, unknown][] = []) => ({
  select: () => query(p, filters),
  where: (f: string, _op: string, v: unknown) => query(p, [...filters, [f, v]]),
  get: async () => ({
    docs: [...store.keys()]
      .filter((k) => k.startsWith(`${p}/`) && filters.every(([f, v]) => store.get(k)![f] === v))
      .map((k) => ({ ...snap(k), ref: ref(k) })),
  }),
});
type Ref = ReturnType<typeof ref>;
const db = {
  doc: ref,
  collection: (p: string) => query(p),
  runTransaction: async (fn: (tx: unknown) => unknown) =>
    fn({
      get: (x: { get(): unknown }) => x.get(),
      set: (r: Ref, v: Record<string, unknown>) => r.set(v),
      update: (r: Ref, v: Record<string, unknown>) => r.update(v),
      delete: (r: Ref) => r.delete(),
    }),
} as unknown as Db;

const bot = createBot({
  db: () => db,
  command: 'x',
  noun: { one: 'Hero', a: 'a Hero' },
  claimField: 'heroId',
  address: 'site/g/',
  paths: { game: (g) => `games/${g}`, lock: (g) => `locks/${g}`, characters: (g) => `games/${g}/heroes` },
  label: { fields: ['name'], of: (d) => String(d.get('name')) },
  refusal: async (gameId) => {
    if (gameId === 'broken') throw new Error('Polar is down');
    return gameId === 'barred' ? 'Not for this game.' : undefined;
  },
});
const app = {
  command: async (c: Call) => ({ data: { content: `own ${c.sub.name} ${c.str('a')} ${c.num('n')} ${c.flag('f')}` } }),
  aliases: {},
};

let clock = 0;
type Answer = { data: { content: string; choices?: { name: string; value: string }[] } };
const send = async (i: Partial<Interaction>, user = 'u1', permissions = '0') =>
  (await bot.handle(
    app,
    { type: 2, guild_id: 'G', channel_id: 'C', member: { user: { id: user }, permissions }, ...i },
    (clock += 10_000),
  )) as Answer;
const cmd = async (name: string, options: Record<string, string | number | boolean> = {}, user = 'u1', permissions = '0') =>
  (
    await send(
      { data: { options: [{ name, type: 1, options: Object.entries(options).map(([n, value]) => ({ name: n, type: 3, value })) }] } },
      user,
      permissions,
    )
  ).data.content;
const MANAGE = '16';
// PBKDF2-SHA-256 of "open sesame" with the salt "s1", as packages/supporter/server.ts stores it.
const lock = async (id: string) => {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('open sesame'), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('s1'), iterations: 100_000 },
    key,
    256,
  );
  store.set(`games/${id}`, { locked: true });
  store.set(`locks/${id}`, { salt: 's1', hash: Buffer.from(bits).toString('hex'), failures: 0, failedSince: 0 });
};

beforeEach(() => {
  clearCaches();
  store.clear();
  store.set('games/g1', {});
  store.set('games/barred', {});
  store.set('games/g1/heroes/h1', { name: 'Mab' });
  store.set('discordGuilds/G', { gameId: 'g1' });
});

describe('link and unlink', () => {
  it('need Manage Channels', async () => {
    expect(await cmd('link', { game: 'g1' })).toContain('Manage Channels');
    expect(await cmd('unlink')).toContain('Manage Channels');
  });
  it('take a game ID or its address, and refuse a missing or barred game', async () => {
    store.delete('discordGuilds/G');
    expect(await cmd('roll')).toContain("isn't linked");
    expect(await cmd('link', { game: 'https://site/g/G1/' }, 'u1', MANAGE)).toContain('now plays game `g1`');
    expect(await cmd('link', { game: 'nothing-here' }, 'u1', MANAGE)).toContain('No game has that ID');
    expect(await cmd('link', { game: 'barred' }, 'u1', MANAGE)).toBe('Not for this game.');
    expect(await cmd('unlink', {}, 'u1', MANAGE)).toContain('no longer linked');
    expect(store.has('discordGuilds/G')).toBe(false);
  });
  it('answer a long text of slashes at once', async () => {
    expect(await cmd('link', { game: `${'/'.repeat(200_000)}\nx` }, 'u1', MANAGE)).toContain('No game has that ID');
  });
  it('take the password of a locked game, and limit wrong tries', async () => {
    await lock('g2');
    expect(await cmd('link', { game: 'g2' }, 'u1', MANAGE)).toContain('has a password');
    expect(await cmd('link', { game: 'g2', password: 'open sesame' }, 'u1', MANAGE)).toContain('now plays');
    expect(store.get('discordGuilds/G')).toMatchObject({ pass: 's1' });
    expect(await cmd('roll')).toContain('own roll');
    for (let i = 0; i < 10; i++) expect(await cmd('link', { game: 'g2', password: `guess ${i}` }, 'u1', MANAGE)).toContain('wrong');
    expect(await cmd('link', { game: 'g2', password: 'open sesame' }, 'u1', MANAGE)).toContain('Too many');
    store.set('locks/g2', { salt: 'new' });
    expect(await cmd('roll')).toContain('has a password');
  });
});

describe('claim and unclaim', () => {
  it('give one Hero to one player, unless the Handler moves it', async () => {
    expect(await cmd('claim', { hero: 'mab' })).toContain('<@u1> now plays **Mab**');
    expect(await cmd('claim', { hero: 'h1' }, 'u2')).toContain('is played by <@u1>');
    expect(await cmd('unclaim', { hero: 'h1' }, 'u2')).toContain('needs the Manage Channels');
    await cmd('claim', { hero: 'h1' }, 'u2', MANAGE);
    expect([...store.keys()].filter((k) => k.startsWith('discordClaims/'))).toEqual(['discordClaims/g1_u2']);
    expect(await cmd('unclaim', { hero: 'h1' }, 'u2')).toContain('free to claim');
    expect(await cmd('unclaim')).toContain('no longer plays a Hero');
    expect(await cmd('claim', { hero: 'who' })).toContain('No Hero by that name');
    expect(await cmd('unclaim', { hero: 'who' })).toContain('No Hero by that name');
  });
  it('tell the app who is claimed', async () => {
    await expect(bot.claimed('g1', 'u1')).resolves.toBeNull();
    await cmd('claim', { hero: 'h1' });
    await expect(bot.claimed('g1', 'u1')).resolves.toEqual({ id: 'h1', name: 'Mab' });
    await expect(bot.claimId('g1', 'u1')).resolves.toBe('h1');
    expect(bot.gone().data.content).toContain('no longer in this game');
  });
});

describe('handle', () => {
  it("answers Discord's ping, and refuses commands outside a server", async () => {
    expect(await bot.handle(app, { type: 1 })).toEqual({ type: 1 });
    expect((await send({ guild_id: '' })).data.content).toContain('server channel');
  });
  it('gives the app its own commands, with typed options and short forms', async () => {
    expect(await cmd('roll', { a: 'str', n: 3, f: true })).toBe('own roll str 3 true');
    const r = await bot.handle(
      { ...app, aliases: { r: { name: 'roll', options: { q: 'a' } } } },
      {
        type: 2,
        guild_id: 'G',
        channel_id: 'C',
        member: { user: { id: 'u9' }, permissions: '0' },
        data: { options: [{ name: 'r', type: 1, options: [{ name: 'q', type: 3, value: 'x' }] }] },
      },
    );
    expect(r).toMatchObject({ data: { content: 'own roll x 0 false' } });
  });
  it('allows one command every 2 seconds', async () => {
    await cmd('roll');
    clock -= 10_000;
    expect(await cmd('roll')).toContain('every 2 seconds');
  });
  it('suggests characters while a player types, and nothing for a game it may not use', async () => {
    const typing = {
      type: 4,
      data: { options: [{ name: 'claim', type: 1, options: [{ name: 'hero', type: 3, value: 'ma', focused: true }] }] },
    };
    expect((await send(typing)).data.choices).toEqual([{ name: 'Mab', value: 'h1' }]);
    clearCaches();
    store.set('discordGuilds/G', { gameId: 'barred' });
    expect((await send(typing)).data.choices).toEqual([]);
  });
  it('suggests nothing when the check of the game fails', async () => {
    const typing = {
      type: 4,
      data: { options: [{ name: 'claim', type: 1, options: [{ name: 'hero', type: 3, value: '', focused: true }] }] },
    };
    store.set('discordGuilds/G', { gameId: 'broken' });
    expect((await send(typing)).data.choices).toEqual([]);
  });
  it('passes a button press on, with a check of this server', async () => {
    const press = { type: 3, guild_id: 'G', data: { custom_id: 'b' } };
    const button = async (_i: Interaction, _now: number, may: (g: string) => Promise<object | undefined>) => ({
      ok: await may('g1'),
      barred: await may('barred'),
    });
    expect(await bot.handle({ ...app, button }, press)).toMatchObject({
      ok: undefined,
      barred: { data: { content: 'Not for this game.' } },
    });
  });
});

describe('cached', () => {
  it('remembers an answer, and forgets a failure', async () => {
    let calls = 0;
    const get = cached(async () => {
      if (!calls++) throw new Error('once');
      return calls;
    });
    await expect(get('k')).rejects.toThrow('once');
    await expect(get('k')).resolves.toBe(2);
    await expect(get('k')).resolves.toBe(2);
  });
});

describe('the registered commands', () => {
  it('name the claim option after the noun', () => {
    expect(sessionCommands({ one: 'Hero', a: 'a Hero' }, 'site/g/').map((c) => c.name)).toEqual(['claim', 'unclaim', 'link', 'unlink']);
  });
  it('make a short form of a command, and its alias', () => {
    const roll = {
      name: 'roll',
      options: [
        { name: 'test', description: 'What' },
        { name: 'ac', description: 'Target' },
      ],
    };
    const { commands, aliases } = shortCommands([{ of: roll, name: 'r', options: { test: 't' } }], 'x');
    // Only a shortened name needs the long one in front.
    const options = [
      { name: 't', description: 'Test: What' },
      { name: 'ac', description: 'Target' },
    ];
    expect(commands).toEqual([{ name: 'r', description: 'Short for /x roll', options }]);
    expect(aliases).toEqual({ r: { name: 'roll', options: { t: 'test' } } });
  });
});

describe('the edges', () => {
  const member = {
    user: { id: '1', username: 'dan', global_name: 'Daniel' as string | null },
    nick: 'Drew' as string | null,
    permissions: '0',
  };

  it('names a roller by character, nickname, display name, username, or nobody', () => {
    expect(rollerName('Mab', member)).toBe('Mab');
    expect(rollerName(null, member)).toBe('Drew');
    expect(rollerName(null, { ...member, nick: null })).toBe('Daniel');
    expect(rollerName(null, { ...member, nick: null, user: { ...member.user, global_name: null } })).toBe('dan');
    expect(rollerName(null)).toBe('Someone');
  });
  it('shapes messages that ping nobody', () => {
    expect(reply('a')).toMatchObject({ type: 4, data: { flags: 0, allowed_mentions: { parse: [] } } });
    expect(privately('a', [1])).toMatchObject({ data: { flags: 64, components: [1] } });
    expect(updateTo('a')).toMatchObject({ type: 7, data: { components: [] } });
  });
  it('lets the app answer its own suggestions, and offers nothing in an unlinked server', async () => {
    const typing = { type: 4, guild_id: 'G', channel_id: 'C', member, data: { options: [{ name: 'roll', type: 1 }] } };
    expect(await bot.handle({ ...app, suggest: async () => ({ own: true }) }, typing)).toEqual({ own: true });
    expect(await bot.handle({ ...app, suggest: async () => null }, typing)).toMatchObject({ data: { choices: [{ name: 'Mab' }] } });
    clearCaches();
    store.delete('discordGuilds/G');
    expect(await bot.handle(app, typing)).toMatchObject({ data: { choices: [] } });
  });
  it('asks a button in a server with no link for the password of a locked game', async () => {
    store.set('games/g1', { locked: true });
    const button = async (_i: Interaction, _now: number, may: (g: string) => Promise<object | undefined>) => ({ no: await may('g1') });
    expect(await bot.handle({ ...app, button }, { type: 3 })).toMatchObject({ no: { data: { flags: 64 } } });
  });
  it('treats a command with no subcommand, or a button the app has none for, as misused', async () => {
    expect((await send({ data: {} })).data.content).toContain('server channel');
    expect((await send({ type: 3 })).data.content).toContain('server channel');
  });
});

describe('the interactions endpoint', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const hex = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex');
  const failed = vi.fn();
  const call = async (method: string, handle: (i: Interaction) => Promise<unknown>, signed = true) => {
    const rawBody = Buffer.from('{"type":1}');
    const at = String(Math.floor(Date.now() / 1000));
    const signature = sign(null, Buffer.concat([Buffer.from(at), rawBody]), privateKey).toString('hex');
    const res = { code: 200, body: undefined as unknown, status: vi.fn(), end: vi.fn(), send: vi.fn(), json: vi.fn() };
    res.status.mockImplementation((code: number) => ((res.code = code), res));
    res.json.mockImplementation((body: unknown) => (res.body = body));
    const get = (h: string) => (h === 'X-Signature-Timestamp' ? at : signed ? signature : undefined);
    await endpoint(() => hex, handle, failed)({ method, get, rawBody, body: { type: 1 } }, res);
    return res;
  };

  it('answers only signed posts', async () => {
    const pong = async () => ({ type: 1 });
    expect((await call('GET', pong)).code).toBe(405);
    expect((await call('POST', pong, false)).code).toBe(401);
    expect((await call('POST', pong)).body).toEqual({ type: 1 });
  });
  it('tells the player when a command fails, and logs why', async () => {
    const boom = new Error('boom');
    expect((await call('POST', () => Promise.reject(boom))).body).toMatchObject({ data: { content: 'Something went wrong. Try again.' } });
    expect(failed).toHaveBeenCalledWith('discordBot failed', boom);
  });
  it('is kept warm by a ping', async () => {
    const fetched = vi.fn(async () => new Response());
    vi.stubGlobal('fetch', fetched);
    await keepWarm('us-east1', 'proj');
    expect(fetched).toHaveBeenCalledWith('https://us-east1-proj.cloudfunctions.net/discordBot', expect.anything());
    vi.unstubAllGlobals();
  });
});
