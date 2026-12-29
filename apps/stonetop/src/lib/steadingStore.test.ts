import { beforeEach, expect, it, vi } from 'vitest';
import { firestoreMockModule, firestoreStore } from '@/test/firestoreMock';
import { doc, runTransaction, updateDoc, writeBatch } from 'firebase/firestore';
import type { Paths } from '@dice-jar/app';
import type { SteadingData, SteadingNPC } from '@/model';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());
const { steadingStore } = await import('./steadingStore');

const PATH = 'games/g1';
const paths = { ref: (g: string) => doc({} as never, 'games', g) } as unknown as Paths;
const npc = (id: string, more: Partial<SteadingNPC> = {}): SteadingNPC => ({ id, name: id, ...more });
const seed = (steading: SteadingData = {}, more = {}) => firestoreStore.set(PATH, { name: 'Winter', schemaVersion: 2, steading, ...more });
const stored = () => firestoreStore.get(PATH)!['steading'] as SteadingData;
const names = (list?: { id: string }[]) => list?.map((x) => x.id);

type Heard = {
  onRemote: ReturnType<typeof vi.fn>;
  page: () => SteadingData;
  edit: (change: (s: SteadingData) => void) => Promise<unknown>;
};
/** One device: its page takes in what the others save, as the record page does. */
const device = async (): Promise<Heard> => {
  const store = steadingStore(paths);
  let page = (await store.load('g1', 'steading'))!;
  const onRemote = vi.fn((_: SteadingData, merge: (local: SteadingData) => SteadingData) => void (page = merge(page)));
  store.watch('g1', 'steading', onRemote);
  return {
    onRemote,
    page: () => page,
    edit: (change) => {
      page = structuredClone(page);
      change(page);
      return store.save('g1', 'steading', page);
    },
  };
};
const addTo = (list: 'residents' | 'neighbors', id: string) => (s: SteadingData) => void (s[list] ??= []).push(npc(id));

beforeEach(() => {
  firestoreStore.reset();
  vi.mocked(runTransaction).mockClear();
  vi.mocked(updateDoc).mockClear();
  vi.mocked(writeBatch).mockClear();
});

it('says that a game is not there, and does not open one that this build cannot read', async () => {
  expect(await steadingStore(paths).load('g1', 'steading')).toBeNull();
  seed({}, { schemaVersion: 3 });
  await expect(steadingStore(paths).load('g1', 'steading')).rejects.toThrow();
});

it('gives a game without a name the empty one, because the rules refuse its other saves', async () => {
  seed({}, { name: undefined });
  await steadingStore(paths).load('g1', 'steading');
  await vi.waitFor(() => expect(firestoreStore.get(PATH)!['name']).toBe(''));
});

it('opens a new steading, and saves only the box that changed', async () => {
  firestoreStore.set(PATH, { name: '', schemaVersion: 2 });
  const { edit, page } = await device();
  expect(names(page().places)).toContain('place-the-stone');
  await edit((s) => void (s.improvements!['market'] = true));
  await edit((s) => void (s.debilities!.lacking = true));
  expect(stored()).toEqual({ improvements: { market: true }, debilities: { lacking: true } });
});

it('writes nothing when nothing changed, and does not hear its own save', async () => {
  seed({ residents: [npc('a', { relationships: [{ targetId: 'b', id: 'r', type: '', targetKind: 'resident' }] })], surplus: 2 });
  const { edit, onRemote } = await device();
  await edit(() => {});
  expect(runTransaction).not.toHaveBeenCalled();
  expect(writeBatch).not.toHaveBeenCalled();
  await edit((s) => void (s.surplus = 3));
  await edit((s) => void (s.residents![0]!.dead = false));
  await edit(addTo('residents', 'b'));
  expect(stored().surplus).toBe(3);
  expect(names(stored().residents)).toEqual(['a', 'b']);
  expect(onRemote).not.toHaveBeenCalled();
});

it('keeps the residents that two devices add at the same time, and shows both on both', async () => {
  seed({ residents: [npc('a')] });
  const [one, two] = [await device(), await device()];
  await Promise.all([one.edit(addTo('residents', 'b')), two.edit(addTo('residents', 'c'))]);
  expect(names(stored().residents)!.sort()).toEqual(['a', 'b', 'c']);
  await vi.waitFor(() => {
    for (const d of [one, two]) expect(names(d.page().residents)!.sort()).toEqual(['a', 'b', 'c']);
  });
});

it('keeps two fields of one resident that two devices change', async () => {
  seed({ residents: [npc('a')] });
  const [one, two] = [await device(), await device()];
  await Promise.all([
    one.edit((s) => void (s.residents![0]!.occupation = 'smith')),
    two.edit((s) => void (s.residents![0]!.notes = 'Knows the road')),
  ]);
  expect(stored().residents).toEqual([npc('a', { occupation: 'smith', notes: 'Knows the road' })]);
});

it('does not bring back or remove what another device changed, when this one saves next', async () => {
  seed({ residents: [npc('a'), npc('b')] });
  const [one, two] = [await device(), await device()];
  await two.edit((s) => void (s.residents = [npc('b'), npc('c')]));
  await one.edit(addTo('residents', 'd'));
  expect(names(stored().residents)).toEqual(['b', 'c', 'd']);
});

it('sends an Undo after the removal that it undoes', async () => {
  seed({ residents: [npc('a')] });
  const one = await device();
  const removed = one.edit((s) => void (s.residents = []));
  const undone = one.edit((s) => void (s.residents = [npc('a')]));
  await Promise.all([removed, undone]);
  expect(names(stored().residents)).toEqual(['a']);
});

it('takes in a change that arrives while its own is on the way', async () => {
  seed({ residents: [npc('a')], places: [] });
  const one = await device();
  const real = vi.mocked(runTransaction).getMockImplementation()!;
  vi.mocked(runTransaction).mockImplementationOnce(async (...args) => {
    firestoreStore.set(PATH, { ...firestoreStore.get(PATH), steading: { residents: [npc('a'), npc('b')], places: [] } });
    const done = await real(...args);
    const now = firestoreStore.get(PATH)!;
    firestoreStore.set(PATH, { ...now, steading: { ...(now['steading'] as object), neighbors: [npc('n')] } });
    return done;
  });
  await one.edit(addTo('residents', 'c'));
  await vi.waitFor(() => expect(names(one.page().neighbors)).toEqual(['n']));
  expect(names(one.page().residents)).toEqual(['a', 'b', 'c']);
  await one.edit(addTo('residents', 'd'));
  expect(names(stored().residents)).toEqual(['a', 'b', 'c', 'd']);
});

it('tries a list again until the connection is back, and in turn', async () => {
  vi.useFakeTimers();
  seed();
  const one = await device();
  vi.mocked(runTransaction).mockRejectedValueOnce(Object.assign(new Error('offline'), { code: 'unavailable' }));
  const saved = Promise.all([one.edit(addTo('residents', 'a')), one.edit(addTo('residents', 'b'))]);
  await vi.advanceTimersByTimeAsync(10);
  expect(stored().residents).toBeUndefined();
  await vi.advanceTimersByTimeAsync(5000);
  await saved;
  expect(names(stored().residents)).toEqual(['a', 'b']);
  vi.useRealTimers();
});

it('reports a list that the server refuses, and sends it again with the next change', async () => {
  seed();
  const one = await device();
  vi.mocked(runTransaction).mockRejectedValueOnce(new Error('denied'));
  await expect(one.edit(addTo('residents', 'a'))).rejects.toThrow('denied');
  await one.edit(addTo('residents', 'b'));
  expect(names(stored().residents)).toEqual(['a', 'b']);
});

it('reports a list of a game that is gone', async () => {
  seed();
  const one = await device();
  firestoreStore.delete(PATH);
  await expect(one.edit(addTo('residents', 'a'))).rejects.toThrow('not found');
});

it('writes every place with the first change, so the built-in ones stay, and keeps the places of two devices', async () => {
  seed({ placesOfInterest: ['Old Mill'] });
  const [one, two] = [await device(), await device()];
  const add = (id: string) => (s: SteadingData) => void s.places!.push({ id, name: id });
  await Promise.all([one.edit(add('x')), two.edit((s) => void (s.places![0]!.notes = 'Cold'))]);
  expect(names(stored().places)).toEqual([...names(two.page().places)!.filter((id) => id !== 'x'), 'x']);
  expect(stored().places).toHaveLength(8);
  expect(stored().places![0]).toEqual({ id: 'place-the-stone', name: 'The Stone', notes: 'Cold' });
});

it('keeps the items of the book that two devices remove, and an Undo takes back only its own', async () => {
  seed();
  const [one, two] = [await device(), await device()];
  await one.edit((s) => void (s.removedFixedItems = ['Mill']));
  await two.edit((s) => void (s.removedFixedItems = [...(s.removedFixedItems ?? []), 'Horses']));
  expect(stored().removedFixedItems).toEqual(['Mill', 'Horses']);
  await one.edit((s) => void (s.removedFixedItems = s.removedFixedItems!.filter((x) => x !== 'Mill')));
  expect(stored().removedFixedItems).toEqual(['Horses']);
});

it('a plain change is on its way at once, so offline it is not lost', async () => {
  seed();
  const one = await device();
  void one.edit((s) => void (s.springNotes = 'Mill'));
  expect(writeBatch).toHaveBeenCalledOnce();
});
