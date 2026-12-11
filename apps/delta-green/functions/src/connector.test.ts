import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newCharacter } from '../../src/model/character';
import { freshLive } from '../../src/model/live';
import { answer } from './connector';

const store = new Map<string, Record<string, unknown>>();

vi.mock('firebase-admin/firestore', () => ({
  getFirestore: () => ({
    doc: (path: string) => ({ get: async () => ({ get: (f: string) => store.get(path)?.[f] }) }),
    collection: (path: string) => ({
      get: async () => ({
        docs: [...store].filter(([k]) => k.startsWith(`${path}/`)).map(([k, v]) => ({ id: k.split('/').at(-1), data: () => v })),
      }),
    }),
  }),
}));

const KEY = 'k'.repeat(40);
const rpc = (method: string, params?: unknown, key = KEY) => answer('POST', key, { jsonrpc: '2.0', id: 1, method, params });
const call = async (args: unknown = {}) => {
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

beforeEach(() => {
  store.clear();
  store.set(`connectorKeys/${KEY}`, { gameId: 'wolf-lamp-1234' });
  store.set('games/wolf-lamp-1234/agents/a1', agent('LAMP', 4));
  store.set('games/wolf-lamp-1234/agents/a2', agent('WOLF'));
});

describe('access', () => {
  it('answers 404 for an unknown or badly formed key', async () => {
    for (const key of ['x'.repeat(40), '', 'short', `${KEY}/agents`]) expect((await rpc('tools/list', undefined, key)).status).toBe(404);
  });
  it('allows POST only', async () => {
    expect((await answer('GET', KEY, undefined)).status).toBe(405);
  });
});

describe('protocol', () => {
  it('initializes with the version the client asks for', async () => {
    const res = await rpc('initialize', { protocolVersion: '2025-06-18' });
    expect(res.body).toMatchObject({ id: 1, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} } } });
  });
  it('accepts a notification with no reply', async () => {
    expect(await answer('POST', KEY, { jsonrpc: '2.0', method: 'notifications/initialized' })).toEqual({ status: 202 });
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
    const text = await call({ name: 'wol' });
    expect(text).toContain('## WOLF');
    expect(text).not.toContain('## LAMP');
    expect(await call({ name: 'nobody' })).toBe('No Agent by that name in this game.');
  });
  it('still lists the other Agents when one sheet is damaged', async () => {
    store.set('games/wolf-lamp-1234/agents/a3', { codename: 'BROKE', character: {} });
    const text = await call();
    expect(text).toContain('## BROKE (sheet cannot be read)');
    expect(text).toContain('## LAMP');
  });
});
