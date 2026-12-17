// What the browser writes, checked against firestore.rules, and how saves are diffed. Firestore itself is faked.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newCharacter } from '@/model/character';
import { freshLive, type Live } from '@/model/live';

type Pairs = Record<string, unknown>;
const writes: { set: Pairs[]; add: Pairs[]; tx: Pairs[]; updates: Pairs[][] } = { set: [], add: [], tx: [], updates: [] };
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
    addDoc: async (_ref: unknown, v: Pairs) => {
      writes.add.push(v);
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

const { advanceAll, createAgent, deleteAgentIfBlank, loadAgent, readImport, saveCharacter, saveLive } = await import('./agents');
const { createGame, logRoll } = await import('./games');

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
  writes.add = [];
  writes.tx = [];
  writes.updates = [];
  commit = async () => {};
});

describe('writes stay inside firestore.rules', () => {
  it('game, agent and roll documents only use fields their hasOnly lists allow', async () => {
    await createGame('kestrel-lantern-abc123');
    createAgent('g');
    createAgent('g', newCharacter(), freshLive(newCharacter()));
    await saveCharacter('g', 'rules', newCharacter());
    await saveLive('g', 'rules', freshLive(newCharacter()));
    await logRoll('g', { agentId: 'a', agentName: 'Drew', label: 'Firearms', chance: 45, penalty: 0, roll: 12, outcome: 'success' });

    expect(allowed('games/{gameId}')).toEqual(expect.arrayContaining(fieldsOf(writes.tx[0]!)));
    for (const p of [...writes.set, ...writes.updates.flat()])
      expect(allowed('agents/{agentId}')).toEqual(expect.arrayContaining(fieldsOf(p)));
    expect(allowed('rolls/{rollId}')).toEqual(expect.arrayContaining(fieldsOf(writes.add[0]!)));
  });

  it('cuts a roll label to the 120 characters the rules allow', async () => {
    await logRoll('g', { agentId: 'a', agentName: 'Drew', label: 'x'.repeat(500), chance: 45, penalty: 0, roll: 12, outcome: 'success' });
    expect(writes.add[0]).toMatchObject({ label: 'x'.repeat(120) });
  });

  it('a sheet stays under the rules caps of 30 keys in character and live', () => {
    const c = newCharacter();
    expect(Object.keys(c).length).toBeLessThanOrEqual(30);
    expect(Object.keys(freshLive(c)).length).toBeLessThanOrEqual(30);
  });
});

describe('saveLive sends only what changed', () => {
  const live = (over: Partial<Live> = {}): Live => ({ ...freshLive(newCharacter()), ...over });

  it('the first save sends the whole sheet, later ones only the changed leaves', async () => {
    await saveLive('g', 'a1', live());
    expect(Object.keys(writes.updates[0]![0]!)).toEqual(['live', 'updatedAt']);
    await saveLive('g', 'a1', live({ hp: 3 }));
    expect(writes.updates[1]).toEqual([{ 'live.hp': 3, updatedAt: expect.any(Number) }]);
  });

  it("checked skills go as additions and removals, so the bot's own checks survive", async () => {
    await saveLive('g', 'a2', live({ checked: ['Alertness', 'Firearms'] }));
    await saveLive('g', 'a2', live({ checked: ['Firearms', 'Search'] }));
    expect(writes.updates[1]).toEqual([
      { 'live.checked': { remove: ['Alertness'] } }, // its own write first: union and remove can't share one
      { 'live.checked': { union: ['Search'] }, updatedAt: expect.any(Number) },
    ]);
  });

  it('a failed save is sent again with the next one', async () => {
    await saveLive('g', 'a3', live());
    commit = async () => {
      throw new Error('offline');
    };
    await expect(saveLive('g', 'a3', live({ hp: 3 }))).rejects.toThrow('offline');
    commit = async () => {};
    await saveLive('g', 'a3', live({ hp: 3, wp: 4 }));
    expect(writes.updates.at(-1)).toEqual([{ 'live.hp': 3, 'live.wp': 4, updatedAt: expect.any(Number) }]);
  });

  it("a rejected save is sent again even after a later save went out, and a later rejection doesn't undo that", async () => {
    await saveLive('g', 'a5', live());
    let reject: (e: Error) => void = () => {};
    commit = () =>
      new Promise<void>((_, r) => {
        reject = r;
      });
    const first = saveLive('g', 'a5', live({ hp: 3 }));
    commit = async () => {};
    await saveLive('g', 'a5', live({ hp: 3, wp: 4 })); // sends only wp: hp is already "sent"
    expect(writes.updates.at(-1)).toEqual([{ 'live.wp': 4, updatedAt: expect.any(Number) }]);
    reject(new Error('rejected'));
    await expect(first).rejects.toThrow('rejected');
    await saveLive('g', 'a5', live({ hp: 3, wp: 4 }));
    expect(writes.updates.at(-1)).toEqual([{ 'live.hp': 3, 'live.wp': 4, updatedAt: expect.any(Number) }]);
  });

  it('two overlapping rejections leave the changes of both to be sent again', async () => {
    await saveLive('g', 'a6', live());
    const rejects: Array<(e: Error) => void> = [];
    commit = () =>
      new Promise<void>((_, r) => {
        rejects.push(r);
      });
    const first = saveLive('g', 'a6', live({ hp: 3 }));
    const second = saveLive('g', 'a6', live({ hp: 3, wp: 4 }));
    rejects[0]!(new Error('no'));
    await expect(first).rejects.toThrow('no');
    rejects[1]!(new Error('no'));
    await expect(second).rejects.toThrow('no');
    commit = async () => {};
    await saveLive('g', 'a6', live({ hp: 3, wp: 4 }));
    expect(writes.updates.at(-1)).toEqual([{ 'live.hp': 3, 'live.wp': 4, updatedAt: expect.any(Number) }]);
  });

  it('three overlapping saves where the rejections come out of order still leave every change to be sent again', async () => {
    await saveLive('g', 'a7', live());
    const rejects: Array<(e: Error) => void> = [];
    commit = () =>
      new Promise<void>((_, r) => {
        rejects.push(r);
      });
    const sends = [
      saveLive('g', 'a7', live({ hp: 3 })),
      saveLive('g', 'a7', live({ hp: 3, wp: 4 })),
      saveLive('g', 'a7', live({ hp: 3, wp: 4, san: 20 })),
    ];
    for (const i of [0, 2, 1]) {
      rejects[i]!(new Error('no'));
      await expect(sends[i]).rejects.toThrow('no');
    }
    commit = async () => {};
    await saveLive('g', 'a7', live({ hp: 3, wp: 4, san: 20 }));
    expect(writes.updates.at(-1)).toEqual([{ 'live.hp': 3, 'live.wp': 4, 'live.san': 20, updatedAt: expect.any(Number) }]);
  });

  it('a rejection that arrives after a reload does not put the old base back', async () => {
    await saveLive('g', 'a8', live());
    let reject: (e: Error) => void = () => {};
    commit = () =>
      new Promise<void>((_, r) => {
        reject = r;
      });
    const pending = saveLive('g', 'a8', live({ hp: 3 }));
    commit = async () => {};
    docs.set('games/g/agents/a8', { character: newCharacter(), live: live({ wp: 7 }) }); // what the server holds when the sheet is reloaded
    await loadAgent('g', 'a8');
    reject(new Error('no'));
    await expect(pending).rejects.toThrow('no');
    await saveLive('g', 'a8', live({ hp: 3, wp: 7 }));
    expect(writes.updates.at(-1)).toEqual([{ 'live.hp': 3, updatedAt: expect.any(Number) }]); // not wp: the reload's value stays the base
  });

  it('a value put back while the previous save is still in flight is sent', async () => {
    await saveLive('g', 'a4', live());
    let land = () => {};
    commit = () =>
      new Promise<void>((r) => {
        land = r;
      });
    const first = saveLive('g', 'a4', live({ hp: 3 }));
    commit = async () => {};
    const second = saveLive('g', 'a4', live());
    land();
    await Promise.all([first, second]);
    expect(writes.updates).toContainEqual([{ 'live.hp': freshLive(newCharacter()).hp, updatedAt: expect.any(Number) }]);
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
      [{ 'live.checked': { remove: ['Alertness'] } }, { 'live.advance.Alertness': gains['b1']![0]![1], updatedAt: expect.any(Number) }],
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

describe('deleteAgentIfBlank', () => {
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
