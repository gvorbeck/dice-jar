// The paths that the shared pages read and write, and what reaches them. Firestore itself is faked.
import { beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { defineGame, defineRecord, defineView, type Paths } from './index';

type Snap = { docs: { id: string; data: () => object }[]; metadata: { fromCache: boolean } };
const listeners = vi.hoisted(() => new Map<string, { ok: (snap: unknown) => void; bad: (e: Error) => void }>());
const deleted = vi.hoisted((): string[] => []);
const written = vi.hoisted((): [string, object][] => []);
const stopped = vi.hoisted((): string[] => []);
const orders = vi.hoisted((): unknown[] => []);
vi.mock('./firebase', () => ({ app: {}, db: {} }));
vi.mock('firebase/firestore', async (original) => ({
  ...(await original<object>()),
  collection: (_db: unknown, path: string) => ({ path }),
  doc: (parent: { path?: string }, path?: string) => ({ id: 'new', path: path ?? `${parent.path}/new` }),
  query: (at: unknown) => at,
  orderBy: (field: string) => void orders.push(field),
  runTransaction: (_db: unknown, run: (tx: object) => unknown) =>
    run({ get: async () => ({ exists: () => false }), set: ({ path }: { path: string }, data: object) => written.push([path, data]) }),
  deleteDoc: async ({ path }: { path: string }) => void deleted.push(path),
  addDoc: async ({ path }: { path: string }, data: object) => void written.push([path, data]),
  setDoc: async ({ path }: { path: string }, data: object) => void written.push([path, data]),
  onSnapshot: ({ path }: { path: string }, ...rest: unknown[]) => {
    const [ok, bad] = rest.filter((f) => typeof f === 'function');
    listeners.set(path, { ok, bad } as never);
    return () => void stopped.push(path);
  },
}));
const { createGame, deleteRecord, openStore, storeFor, storeOf } = await import('./store');

const schema = z.object({ name: z.string() });
const record = (path: string, collection: string, field?: string) =>
  defineRecord({
    path,
    noun: 'Thing',
    plural: 'Things',
    collection,
    ...(field && { field }),
    view: async () => ({
      default: defineView({ schema, empty: () => ({ name: '' }), isBlank: () => true, summary: (r) => ({ name: r.name }), sheet: [] }),
    }),
    card: (s) => ({ title: s.name, lines: [] }),
  });
const game = defineGame({
  app: 'tiny',
  site: { name: 'Tiny', sep: ' ' },
  recentKey: 't',
  idWords: async () => [],
  records: [record('c', 'characters', 'character'), record('s', 'ships', 'ship')],
  legal: () => null,
});
const snap = (...names: string[]): Snap => ({
  docs: names.map((name) => ({ id: name, data: () => ({ name }) })),
  metadata: { fromCache: false },
});
beforeEach(() => {
  for (const log of [deleted, written, stopped, orders]) log.length = 0;
  listeners.clear();
});

it('watches a list for each record, and one that fails holds up no other', () => {
  const seen = vi.fn();
  const stop = storeOf(game).subRecords('oak', seen);
  expect([...listeners.keys()]).toEqual(['games/oak/characters', 'games/oak/ships']);
  listeners.get('games/oak/ships')!.bad(new Error('denied'));
  listeners.get('games/oak/characters')!.ok(snap('Karg'));
  expect(seen).toHaveBeenLastCalledWith({ c: { data: [{ id: 'Karg', data: { name: 'Karg' } }] }, s: { error: new Error('denied') } });
  stop();
  expect(stopped).toEqual(['games/oak/characters', 'games/oak/ships']);
});

it('lists a record in the order of the field that it names', () => {
  storeOf({ ...game, records: [record('c', 'characters'), { ...record('s', 'ships'), order: 'place' }] }).subRecords('oak', () => {});
  expect(orders).toEqual(['createdAt', 'place']);
});

it('makes a game, with the fields that only this game has', async () => {
  await createGame(game, 'oak');
  await createGame({ ...game, doc: { fresh: () => ({ name: '', schemaVersion: 2 }), readable: () => true } }, 'elm');
  expect(written).toEqual([
    ['games/oak', { createdAt: expect.any(Number), schemaVersion: 1 }],
    ['games/elm', { createdAt: expect.any(Number), schemaVersion: 2, name: '' }],
  ]);
});

it('makes and deletes a record under its own collection', async () => {
  const [, ship] = game.records;
  const { view, store } = await openStore(ship!);
  await store.create('oak', view.empty(), () => {});
  expect(written).toEqual([['games/oak/ships/new', expect.objectContaining({ name: '', ship: { name: '' } })]]);
  await deleteRecord(ship!, 'oak', 'x');
  expect(deleted).toEqual(['games/oak/ships/x']);
});

it('makes a record without `field` as the document itself', async () => {
  const { view, store } = await openStore(record('n', 'notes'));
  await store.create('oak', view.empty(), () => {});
  expect(written).toEqual([['games/oak/notes/new', { name: '', createdAt: expect.any(Number), updatedAt: expect.any(Number) }]]);
});

it('keeps a record that each game has once in the game document, with no list', async () => {
  const { collection: _, ...rest } = record('camp', 'unused');
  const load = vi.fn(rest.load);
  const camp = { ...rest, load, single: true as const };
  storeOf({ ...game, records: [...game.records, camp] }).subRecords('oak', () => {});
  expect([...listeners.keys()]).toEqual(['games/oak/characters', 'games/oak/ships']);
  const seen: Paths[] = [];
  const view = { ...(await camp.load()), store: (at: Paths) => (seen.push(at), {} as never) };
  storeFor(camp, view);
  expect(seen[0]!.ref('oak', 'camp')).toMatchObject({ path: 'games/oak' });
  expect(() => seen[0]!.collection('oak')).toThrow('no collection');
});

it('backs up the first record of the game, and reads an older log with the reader of the game', () => {
  const read = (id: string) => ({ id, characterId: '', characterName: '', label: 'Old', detail: '', total: 1, createdAt: 1 });
  const agents = { ...game, records: [record('c', 'agents')], rolls: { log: async () => {}, read } };
  const seen = vi.fn();
  storeOf(agents).subRolls('oak', seen, vi.fn());
  listeners.get('games/oak/rolls')!.ok(snap('r1'));
  expect(seen).toHaveBeenCalledWith([read('r1')]);
});

it('writes a roll with the writer of the game, or without the values of an older log', async () => {
  const roll = { characterId: 'a', characterName: 'Ada', label: 'Swim', detail: 'ok', total: 7, data: { chance: 40 } };
  const log = vi.fn(async () => {});
  const read = () => ({}) as never;
  await storeOf({ ...game, rolls: { log, read } }).logRoll('oak', roll);
  expect(log).toHaveBeenCalledWith({ path: 'games/oak/rolls' }, roll);
  await storeOf(game).logRoll('oak', roll);
  const { data: _data, ...plain } = roll;
  expect(written).toEqual([['games/oak/rolls', { ...plain, createdAt: expect.anything() }]]);
});
