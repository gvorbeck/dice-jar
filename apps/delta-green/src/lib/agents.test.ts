// What the browser writes, checked against firestore.rules, and how saves are diffed. Firestore itself is faked.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newCharacter } from '@/model/character';
import { freshLive, type Live } from '@/model/live';
import { toEntry } from './rollLog';
import { readyCharacter } from '../../test/stored';

type Pairs = Record<string, unknown>;
const writes: { set: Pairs[]; tx: Pairs[]; updates: Pairs[][] } = { set: [], tx: [], updates: [] };
let commit = async () => {};
const docs = new Map<string, Pairs>(); // what getDoc reads, by path
const deleted: string[] = [];

vi.mock('./firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => {
  class FieldPath {
    segments: string[];
    constructor(...s: string[]) {
      this.segments = s;
    }
  }
  const key = (f: unknown) => (f instanceof FieldPath ? f.segments.join('.') : String(f));
  const pairsOf = (args: unknown[]) => {
    const p: Pairs = {};
    for (let i = 0; i < args.length; i += 2) p[key(args[i])] = args[i + 1];
    return p;
  };
  return {
    FieldPath,
    arrayUnion: (...v: unknown[]) => ({ union: v }),
    arrayRemove: (...v: unknown[]) => ({ remove: v }),
    deleteField: () => ({ deleted: true }),
    serverTimestamp: () => ({ serverTime: true }),
    collection: (_db: unknown, path: string) => ({ path }),
    doc: (parent: { path?: string }, path?: string) => ({ id: 'new', path: path ?? `${parent.path}/new` }),
    getDoc: async (ref: { path: string }) => ({ exists: () => docs.has(ref.path), data: () => docs.get(ref.path) }),
    setDoc: async (_ref: unknown, v: Pairs) => {
      writes.set.push(v);
    },
    runTransaction: async (_db: unknown, fn: (tx: unknown) => Promise<void>) =>
      fn({
        get: async (ref: { path: string }) => ({ ref, exists: () => docs.has(ref.path), data: () => docs.get(ref.path) }),
        delete: (ref: { path: string }) => void deleted.push(ref.path),
        set: (_ref: unknown, v: Pairs) => {
          writes.tx.push(v);
        },
      }),
    updateDoc: async (_ref: unknown, ...args: unknown[]) => {
      await commit();
      writes.updates.push([pairsOf(args)]);
    },
    writeBatch: () => {
      const batch: Pairs[] = [];
      return {
        update: (_ref: unknown, ...args: unknown[]) => {
          batch.push(pairsOf(args));
        },
        commit: async () => {
          await commit();
          writes.updates.push(batch);
        },
      };
    },
  };
});

const { advanceAll, agents, createAgent, readImport } = await import('./agents');
const { createGame } = await import('./games');
const { isBlankAgent } = await import('@/model/summary');

/** The hasOnly list of the first match block whose path starts with `path`. */
const RULES = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
const allowed = (path: string) => {
  const at = RULES.indexOf(`match /${path}`);
  const list = at < 0 ? null : /hasOnly\((\[[^\]]*\])\)/.exec(RULES.slice(at));
  if (!list) throw new Error(`firestore.rules has no hasOnly list under "match /${path}"; update this test if it moved`);
  return JSON.parse(list[1]!.replace(/'/g, '"')) as string[];
};
const fieldsOf = (p: Pairs) => [...new Set(Object.keys(p).map((k) => k.split('.')[0]))];

beforeEach(() => {
  writes.set = [];
  writes.tx = [];
  writes.updates = [];
  commit = async () => {};
});

describe('writes stay inside firestore.rules', () => {
  it('game, agent and roll documents only use fields their hasOnly lists allow', async () => {
    await createGame('kestrel-lantern-abc123');
    createAgent('g');
    createAgent('g', newCharacter(), freshLive(newCharacter()));
    docs.set('games/g/agents/rules', { character: newCharacter(), live: null });
    await agents.load('g', 'rules');
    await agents.save('g', 'rules', { character: newCharacter(), live: freshLive(newCharacter()) });

    expect(allowed('games/{gameId}')).toEqual(expect.arrayContaining(fieldsOf(writes.tx[0]!)));
    for (const p of [...writes.set, ...writes.updates.flat()])
      expect(allowed('agents/{agentId}')).toEqual(expect.arrayContaining(fieldsOf(p)));
    const data = { chance: 45, penalty: 0, outcome: 'success' };
    const entry = toEntry({ characterId: 'a', characterName: 'Drew', label: 'Firearms', detail: '', total: 12 }, data);
    expect(allowed('rolls/{rollId}')).toEqual(expect.arrayContaining(Object.keys(entry)));
  });

  it('a sheet stays under the rules caps of 30 keys in character and live', () => {
    const c = newCharacter();
    expect(Object.keys(c).length).toBeLessThanOrEqual(30);
    expect(Object.keys(freshLive(c)).length).toBeLessThanOrEqual(30);
  });
});

describe('the store of the Agent page', () => {
  type Agent = NonNullable<Awaited<ReturnType<typeof agents.load>>>;
  const c = newCharacter();
  const agent = (over: Partial<Live> = {}): Agent => ({ character: c, live: { ...freshLive(c), ...over } });
  const summary = { name: '', codename: '', profession: '', updatedAt: expect.any(Number) };
  const open = (id: string, stored: object = agent()) => {
    docs.set(`games/g/agents/${id}`, stored as Pairs);
    return agents.load('g', id);
  };

  it('sends only what changed', async () => {
    await open('a1');
    await agents.save('g', 'a1', agent({ hp: 3 }));
    expect(writes.updates).toEqual([[{ 'live.hp': 3, ...summary }]]);
  });

  it("checked skills go as additions and removals, so the bot's own checks survive", async () => {
    await open('a2', agent({ checked: ['Alertness', 'Firearms'] }));
    await agents.save('g', 'a2', agent({ checked: ['Firearms', 'Search'] }));
    expect(writes.updates).toEqual([
      [
        { 'live.checked': { remove: ['Alertness'] } }, // its own write first: union and remove can't share one
        { 'live.checked': { union: ['Search'] }, ...summary },
      ],
    ]);
  });

  it('a failed save is sent again with the next one', async () => {
    await open('a3');
    commit = async () => {
      throw new Error('offline');
    };
    await expect(agents.save('g', 'a3', agent({ hp: 3 }))).rejects.toThrow('offline');
    commit = async () => {};
    await agents.save('g', 'a3', agent({ hp: 3, wp: 4 }));
    expect(writes.updates).toEqual([[{ 'live.hp': 3, 'live.wp': 4, ...summary }]]);
  });

  it('a complete Agent without a sheet opens with one, and the first save sends all of it', async () => {
    const ready = readyCharacter();
    const opened = await open('a4', { character: ready, live: null });
    expect(opened!.live).toEqual(freshLive(ready));
    await agents.save('g', 'a4', { ...opened!, live: { ...opened!.live!, hp: 3 } });
    expect(writes.updates[0]![0]!['live']).toMatchObject({ hp: 3, wp: opened!.live!.wp });
    expect(await open('a5', { character: c, live: null })).toEqual({ character: c, live: null }); // still in creation
  });

  it('a damaged sheet says so', async () => {
    await expect(open('a6', { character: 'not a sheet', live: null })).rejects.toThrow();
  });
});

describe('advanceAll ends the session for every agent (p. 28)', () => {
  it('advances checked skills, skips agents with none or a damaged sheet, and sends only the changes', async () => {
    const c = newCharacter();
    docs.set('games/g/agents/b1', { character: c, live: { ...freshLive(c), checked: ['Alertness'] } });
    docs.set('games/g/agents/b2', { character: c, live: freshLive(c) });
    docs.set('games/g/agents/b3', { character: c, live: null });
    docs.set('games/g/agents/b4', { character: 'not a sheet', live: null });
    const { gains, failed } = await advanceAll('g', ['b1', 'b2', 'b3', 'b4', 'gone']);
    expect(gains).toEqual({ b1: [['Alertness', expect.any(Number)]] });
    expect(failed).toEqual([]);
    expect(writes.updates).toEqual([
      [
        { 'live.checked': { remove: ['Alertness'] } },
        { 'live.advance.Alertness': gains['b1']![0]![1], name: '', codename: '', profession: '', updatedAt: expect.any(Number) },
      ],
    ]);
  });
  it('a failed save is reported for that agent and the others still advance', async () => {
    const c = newCharacter();
    docs.set('games/g/agents/c1', { character: c, live: { ...freshLive(c), checked: ['Alertness'] } });
    docs.set('games/g/agents/c2', { character: c, live: { ...freshLive(c), checked: ['Alertness'] } });
    let first = true;
    commit = async () => {
      if (first) {
        first = false;
        throw new Error('offline');
      }
    };
    const { gains, failed } = await advanceAll('g', ['c1', 'c2']);
    expect(failed).toEqual(['c1']);
    expect(Object.keys(gains)).toEqual(['c2']);
  });
});

const deleteAgentIfBlank = (g: string, id: string) => agents.deleteIfBlank(g, id, isBlankAgent);
describe('deleteIfBlank', () => {
  it('deletes a stored agent that is still a new, untouched sheet', async () => {
    deleted.length = 0;
    docs.set('games/g/agents/n1', { character: newCharacter(), live: null });
    await deleteAgentIfBlank('g', 'n1');
    expect(deleted).toEqual(['games/g/agents/n1']);
  });
  it('leaves an agent with any change, one with a live sheet, one that is gone, and one it cannot read', async () => {
    deleted.length = 0;
    const c = newCharacter();
    docs.set('games/g/agents/n2', { character: { ...c, details: { ...c.details, name: 'Cole' } }, live: null });
    docs.set('games/g/agents/n3', { character: { ...c, stats: { ...c.stats, STR: 11 } }, live: null });
    docs.set('games/g/agents/n4', { character: c, live: freshLive(c) });
    docs.set('games/g/agents/n5', { character: 'not a sheet', live: null });
    for (const id of ['n2', 'n3', 'n4', 'n5', 'none']) await deleteAgentIfBlank('g', id);
    expect(deleted).toEqual([]);
  });
});

describe('readImport', () => {
  const doc = (c: ReturnType<typeof newCharacter>, live: Live | null) => ({
    name: '',
    codename: '',
    profession: '',
    character: c,
    live,
    createdAt: expect.any(Number),
    updatedAt: expect.any(Number),
  });

  it('reads a game backup with its IDs, older backups included, and a single exported Agent, and refuses anything else', () => {
    const c = newCharacter(),
      live = freshLive(c);
    const agents = [
      { id: 'a1', character: c, live },
      { character: c, live: null },
    ];
    const found = [
      { id: 'a1', data: doc(c, live) },
      { id: undefined, data: doc(c, null) },
    ];
    expect(readImport({ app: 'YOURCODENA.ME', gameId: 'g', characters: agents }, 'g')).toEqual(found);
    expect(readImport({ app: 'yourcodena.me', gameId: 'g', agents }, 'g')).toEqual(found); // the format before the shared backup
    // Another game's file gets new IDs: the Discord bot keys a held SAN loss by Agent ID alone.
    expect(readImport({ app: 'YOURCODENA.ME', gameId: 'other', characters: agents }, 'g').map((a) => a.id)).toEqual([undefined, undefined]);
    expect(readImport({ app: 'yourcodena.me', gameId: 'other', agents }, 'g').map((a) => a.id)).toEqual([undefined, undefined]);
    expect(readImport(c, 'g')).toEqual([{ data: doc(c, null) }]);
    expect(() => readImport({ app: 'Glyph Quest', characters: agents }, 'g')).toThrow();
    expect(() => readImport({ agents: [] }, 'g')).toThrow();
    expect(() => readImport({ agents: [{ character: { nonsense: true } }] }, 'g')).toThrow();
    expect(() => readImport({ nonsense: true }, 'g')).toThrow();
    expect(() => readImport(null, 'g')).toThrow();
  });
});
