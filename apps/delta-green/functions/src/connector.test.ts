import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newCharacter } from '../../src/model/character';
import { freshLive } from '../../src/model/live';
import { clearCaches } from './bot';
import { answer, callerIp } from './connector';

const store = new Map<string, Record<string, unknown>>();
let reads = 0;
let limited = 0;

vi.mock('firebase-admin/firestore', () => {
  const list = (path: string) => [...store].filter(([k]) => k.startsWith(`${path}/`));
  return {
    FieldPath: class {},
    FieldValue: {},
    Timestamp: class {},
    getFirestore: () => ({
      doc: (path: string) => ({ get: async () => (reads++, { exists: store.has(path) }) }),
      collection: (path: string) => ({
        limit: (n: number) => ({
          get: async () => {
            reads++;
            limited = n;
            return {
              docs: list(path)
                .slice(0, n)
                .map(([k, v]) => ({ id: k.split('/').at(-1), data: () => v })),
            };
          },
        }),
      }),
    }),
  };
});

const CLAUDE = '160.79.106.9';
const GAME = 'wolf-lamp-1234';
const rpc = (method: string, params?: unknown, ip = CLAUDE) => answer('POST', ip, { jsonrpc: '2.0', id: 1, method, params });
const call = async (args: unknown = { game: GAME }) => {
  const res = await rpc('tools/call', { name: 'get_agents', arguments: args });
  return (res.body as { result: { content: { text: string }[] } }).result.content[0]!.text;
};

const agent = (codename: string, hp?: number) => {
  const c = newCharacter();
  c.details.codename = codename;
  c.details.appearance = 'Tall';
  c.motivations = ['Truth'];
  return {
    codename,
    name: '',
    character: c,
    live: hp === undefined ? null : { ...freshLive(c), hp, advance: { Alertness: 7 }, exhausted: true },
  };
};

let now = 0;
beforeEach(() => {
  vi.useFakeTimers({ now: (now += 3_600_000) }); // a fresh rate window and an empty cache for each test
  clearCaches();
  reads = 0;
  store.clear();
  store.set(`games/${GAME}`, { createdAt: 1 });
  store.set(`games/${GAME}/agents/a1`, agent('LAMP', 4));
  store.set(`games/${GAME}/agents/a2`, agent('WOLF'));
});

describe('callers', () => {
  it('answers only the addresses connectors call from', async () => {
    for (const ip of ['160.79.104.0', '160.79.111.255', '::ffff:160.79.105.1']) expect((await rpc('ping', {}, ip)).status).toBe(200);
    for (const ip of ['160.79.112.1', '8.8.8.8', '', 'nonsense']) expect((await rpc('ping', {}, ip)).status).toBe(403);
    expect(reads).toBe(0);
  });
  it('takes the address the front end appended, not one the caller wrote', () => {
    expect(callerIp('160.79.104.1, 8.8.8.8', '10.0.0.1')).toBe('8.8.8.8');
    expect(callerIp(undefined, '10.0.0.1')).toBe('10.0.0.1');
  });
  it('allows POST only', async () => {
    expect((await answer('GET', CLAUDE, undefined)).status).toBe(405);
  });
});

describe('protocol', () => {
  it('initializes with the version the client asks for', async () => {
    const res = await rpc('initialize', { protocolVersion: '2025-06-18' });
    expect(res.body).toMatchObject({ id: 1, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} } } });
  });
  it('accepts a notification with no reply', async () => {
    expect(await answer('POST', CLAUDE, { jsonrpc: '2.0', method: 'notifications/initialized' })).toEqual({ status: 202 });
  });
  it('lists one read-only tool', async () => {
    const res = await rpc('tools/list');
    expect(res.body).toMatchObject({ result: { tools: [{ name: 'get_agents', annotations: { readOnlyHint: true } }] } });
  });
  it('answers ping, and an error for an unknown method or tool', async () => {
    expect((await rpc('ping')).body).toMatchObject({ result: {} });
    expect((await rpc('resources/list')).body).toMatchObject({ error: { code: -32601 } });
    expect((await rpc('tools/call', { name: 'delete_agent' })).body).toMatchObject({ error: { code: -32602 } });
  });
});

describe('get_agents', () => {
  it('gives current values, with play-time growth and conditions', async () => {
    const text = await call();
    expect(text).toContain('## LAMP');
    expect(text).toContain('HP 4/10');
    expect(text).toContain('Alertness 27');
    expect(text).toContain('Exhausted −20%');
    expect(text).toContain('Motivations: Truth');
    expect(text).toContain('appearance: Tall');
    expect(text).toContain('## WOLF (no live sheet yet: starting values)');
  });
  it('filters by name', async () => {
    const text = await call({ game: GAME, name: 'wol' });
    expect(text).toContain('## WOLF');
    expect(text).not.toContain('## LAMP');
    expect(await call({ game: GAME, name: 'nobody' })).toBe('No Agent by that name in this game.');
  });
  it('refuses a missing or malformed game ID without reading the database', async () => {
    for (const game of [undefined, 7, '', 'a/b', 'x'.repeat(500)]) expect(await call({ game })).toBe('No such game.');
    expect(reads).toBe(0);
    expect(await call({ game: 'no-such-1234' })).toBe('No such game.');
  });
  it('still lists the other Agents when one sheet is damaged', async () => {
    store.set(`games/${GAME}/agents/a3`, { codename: 'BROKE', character: {} });
    const text = await call();
    expect(text).toContain('## BROKE (sheet cannot be read)');
    expect(text).toContain('## LAMP');
  });
});

describe('abuse limits', () => {
  it('reads a game once for repeated calls, and at most 30 Agents', async () => {
    await call();
    await call({ game: GAME, name: 'lamp' });
    expect(reads).toBe(2);
    expect(limited).toBe(30);
    vi.advanceTimersByTime(31_000);
    await call();
    expect(reads).toBe(4);
  });
  it('stops after 30 tool calls in a minute', async () => {
    for (let i = 0; i < 30; i++) await call();
    expect((await rpc('tools/call', { name: 'get_agents', arguments: { game: GAME } })).status).toBe(429);
    vi.advanceTimersByTime(60_000);
    expect(await call()).toContain('## LAMP');
  });
});
