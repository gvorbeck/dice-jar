// The paths that the shared pages read and write, and what reaches them. Firestore itself is faked.
import { beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { defineGame, defineRecord, defineView } from './index';

type Snap = { docs: { id: string; data: () => object }[]; metadata: { fromCache: boolean } };
const listeners = vi.hoisted(() => new Map<string, { ok: (snap: unknown) => void; bad: (e: Error) => void }>());
const deleted = vi.hoisted((): string[] => []);
const written = vi.hoisted((): [string, object][] => []);
const stopped = vi.hoisted((): string[] => []);
vi.mock('./firebase', () => ({ app: {}, db: {} }));
vi.mock('firebase/firestore', async (original) => ({
  ...(await original<object>()),
  collection: (_db: unknown, path: string) => ({ path }),
  doc: (parent: { path?: string }, path?: string) => ({ id: 'new', path: path ?? `${parent.path}/new` }),
  query: (at: unknown) => at,
  orderBy: () => ({}),
  deleteDoc: async ({ path }: { path: string }) => void deleted.push(path),
  setDoc: async ({ path }: { path: string }, data: object) => void written.push([path, data]),
  onSnapshot: ({ path }: { path: string }, ...rest: unknown[]) => {
    const [ok, bad] = rest.filter((f) => typeof f === 'function');
    listeners.set(path, { ok, bad } as never);
    return () => void stopped.push(path);
  },
}));
const { deleteRecord, openStore, storeOf } = await import('./store');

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
  for (const log of [deleted, written, stopped]) log.length = 0;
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

it('makes and deletes a record under its own collection', async () => {
  const [, ship] = game.records;
  const { view, store } = await openStore(ship!);
  await store.create('oak', view.empty());
  expect(written).toEqual([['games/oak/ships/new', expect.objectContaining({ name: '', ship: { name: '' } })]]);
  await deleteRecord(ship!, 'oak', 'x');
  expect(deleted).toEqual(['games/oak/ships/x']);
});

it('refuses a record without `field` that has no store of its own', async () => {
  await expect(openStore(record('n', 'notes'))).rejects.toThrow('needs its own store');
});
