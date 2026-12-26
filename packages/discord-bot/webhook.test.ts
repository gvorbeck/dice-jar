import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { discordChannel, isWebhookUrl, postWebhook } from './webhook';

const URL_ = `https://discord.com/api/webhooks/${'1'.repeat(19)}/${'A'.repeat(68)}`;
const store = new Map<string, Record<string, unknown>>();
const ref = (path: string) => ({
  get: async () => ({ exists: store.has(path), get: (f: string) => store.get(path)?.[f] }),
  set: async (v: Record<string, unknown>) => void store.set(path, v),
  update: async (v: Record<string, unknown>) => void store.set(path, { ...store.get(path), ...v }),
  delete: async () => void store.delete(path),
});
class HttpsError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
const warn = vi.fn();
const channel = discordChannel({
  game: (g) => ref(`games/${g}`),
  member: (g, uid) => ref(`games/${g}/members/${uid}`),
  secret: (g) => ref(`gameSecrets/${g}`),
  hello: (g) => `hello ${g}`,
  refusal: async (gameId) => (gameId === 'free-game' ? 'Premium only.' : undefined),
  deleteField: 'DELETE',
  HttpsError,
  warn,
});

const discord = { name: 'Table' as string | null, status: 204, sent: [] as string[] };
beforeEach(() => {
  store.clear();
  warn.mockClear();
  Object.assign(discord, { name: 'Table', status: 204, sent: [] });
  store.set('games/g1', {});
  store.set('games/free-game', {});
  vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
    if (init?.method !== 'POST') return discord.name === null ? new Response(null, { status: 404 }) : Response.json({ name: discord.name });
    discord.sent.push((JSON.parse(String(init.body)) as { content: string }).content);
    return new Response(null, { status: discord.status });
  });
});
afterEach(() => vi.unstubAllGlobals());

const panel = (data: unknown, uid?: string) => channel.panel({ data, ...(uid && { auth: { uid } }) });
const code = (p: Promise<unknown>) => expect(p.catch((e: HttpsError) => e.code)).resolves;

describe('the game page panel', () => {
  it('connects, reports and disconnects, and never sends the address back', async () => {
    await expect(panel({ gameId: 'g1' })).resolves.toEqual({ connected: false, name: '' });
    await expect(panel({ gameId: 'g1', url: ` ${URL_} ` })).resolves.toEqual({ connected: true, name: 'Table' });
    expect(discord.sent).toEqual(['hello g1']);
    expect(store.get('gameSecrets/g1')).toMatchObject({ webhookUrl: URL_, webhookName: 'Table' });
    await expect(panel({ gameId: 'g1' })).resolves.toEqual({ connected: true, name: 'Table' });
    await expect(panel({ gameId: 'g1', url: '' })).resolves.toEqual({ connected: false, name: '' });
    expect(store.has('gameSecrets/g1')).toBe(false);
  });
  it('refuses a game it may not act for', async () => {
    await code(panel({ gameId: '!' })).toBe('invalid-argument');
    await code(panel(undefined)).toBe('invalid-argument');
    await code(panel({ gameId: 'nothing' })).toBe('not-found');
    await code(panel({ gameId: 'free-game' })).toBe('failed-precondition');
  });
  it('lets only a browser that gave the password into a locked game', async () => {
    store.set('games/g1', { locked: true });
    await code(panel({ gameId: 'g1' })).toBe('permission-denied');
    await code(panel({ gameId: 'g1' }, 'stranger')).toBe('permission-denied');
    store.set('games/g1/members/m1', {});
    await expect(panel({ gameId: 'g1' }, 'm1')).resolves.toMatchObject({ connected: false });
  });
  it('takes only a webhook that Discord knows and accepts', async () => {
    await code(panel({ gameId: 'g1', url: 'https://example.com/hook' })).toBe('invalid-argument');
    await code(panel({ gameId: 'g1', url: 7 })).toBe('invalid-argument');
    discord.name = null;
    await code(panel({ gameId: 'g1', url: URL_ })).toBe('failed-precondition');
    Object.assign(discord, { name: 'Table', status: 429 });
    await code(panel({ gameId: 'g1', url: URL_ })).toBe('unavailable');
    expect(store.has('gameSecrets/g1')).toBe(false);
  });
});

describe('posting to the channel', () => {
  const connect = (gameId: string) => store.set(`gameSecrets/${gameId}`, { webhookUrl: URL_ });

  it('does nothing with no webhook, or for a game that may not post', async () => {
    await channel.post('g1', 'a');
    connect('free-game');
    await channel.post('free-game', 'b');
    expect(discord.sent).toEqual([]);
    await expect(channel.connected('g1')).resolves.toBe(false);
    await expect(channel.connected('free-game')).resolves.toBe(false);
  });
  it('posts, and forgets a webhook deleted in Discord', async () => {
    connect('g1');
    await expect(channel.connected('g1')).resolves.toBe(true);
    await channel.post('g1', 'a');
    expect(discord.sent).toEqual(['a']);
    discord.status = 500;
    await channel.post('g1', 'b');
    expect(warn).toHaveBeenCalledWith('Discord did not take a post', { gameId: 'g1', status: 500 });
    discord.status = 404;
    await channel.post('g1', 'c');
    expect(store.get('gameSecrets/g1')).toEqual({ webhookUrl: 'DELETE' });
  });
});

describe('isWebhookUrl', () => {
  it('accepts Discord webhooks and nothing else', () => {
    expect(isWebhookUrl(URL_)).toBe(true);
    expect(isWebhookUrl(URL_.replace('discord.com', 'ptb.discord.com'))).toBe(true);
    for (const bad of [URL_.replace('https', 'http'), URL_.replace('discord.com', 'discord.com.evil.example'), `${URL_}?x=1`, ''])
      expect(isWebhookUrl(bad)).toBe(false);
  });
});

describe('postWebhook', () => {
  it('blocks every ping', async () => {
    let sent: { allowed_mentions?: unknown } = {};
    const fake = (async (_url: string, init: RequestInit) => {
      sent = JSON.parse(String(init.body));
      return new Response(null, { status: 204 });
    }) as typeof fetch;
    expect(await postWebhook(URL_, '@everyone', fake)).toBe(204);
    expect(sent.allowed_mentions).toEqual({ parse: [] });
  });
});
