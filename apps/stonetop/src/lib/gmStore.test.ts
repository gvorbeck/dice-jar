import { beforeEach, expect, it, vi } from 'vitest';
import { firestoreMockModule, firestoreStore } from '@/test/firestoreMock';
import { deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';
import type { Paths } from '@dice-jar/app';
import type { GmPage } from '../gm';
import type { Threat } from '@/model';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());
const { gmStore } = await import('./gmStore');

const PATH = 'games/g1';
const paths = { ref: (g: string) => doc({} as never, 'games', g) } as unknown as Paths;
const threat = (id: string, more: Partial<Threat> = {}): Threat => ({ id, name: id, type: 'villain', tracker: 'nearby', ...more });
const seed = (...threats: Threat[]) => {
  firestoreStore.set(PATH, { name: 'Winter', schemaVersion: 2 });
  threats.forEach((t, order) => firestoreStore.set(`${PATH}/threats/${t.id}`, { ...t, order }));
};
const stored = () => firestoreStore.list(`${PATH}/threats`).map((d) => d.data);
const names = (page: GmPage) => page.threatList?.map((t) => t.id);

const device = async () => {
  const store = gmStore(paths);
  let page = (await store.load('g1', 'gm'))!;
  const onRemote = vi.fn((_: GmPage, merge: (local: GmPage) => GmPage) => void (page = merge(page)));
  const stop = store.watch('g1', 'gm', onRemote);
  return {
    onRemote,
    stop,
    page: () => page,
    edit: (change: (page: GmPage) => void) => {
      page = structuredClone(page);
      change(page);
      return store.save('g1', 'gm', page);
    },
  };
};

beforeEach(() => {
  firestoreStore.reset();
  for (const write of [setDoc, updateDoc, deleteDoc]) vi.mocked(write).mockClear();
});

it('says that a game is not there', async () => {
  expect(await gmStore(paths).load('g1', 'gm')).toBeNull();
});

it('reads the threats in their order, and leaves out one that it cannot read', async () => {
  seed(threat('z'), threat('a'));
  firestoreStore.set(`${PATH}/threats/bad`, { id: 'bad', order: 2 });
  const { page } = await device();
  expect(names(page())).toEqual(['z', 'a']);
});

it('saves one field of the content, and the questions', async () => {
  seed();
  const { edit, onRemote } = await device();
  await edit((g) => void (g.content!.veiled = 'Spiders'));
  await edit((g) => void (g.iWonder = 'Who?'));
  expect(firestoreStore.get(PATH)).toMatchObject({ content: { veiled: 'Spiders' }, iWonder: 'Who?', name: 'Winter' });
  expect(updateDoc).toHaveBeenCalledTimes(2);
  expect(onRemote).not.toHaveBeenCalled();
});

it('writes one document for each threat that changed, and does not hear its own save', async () => {
  seed(threat('a'), threat('b'), threat('c', { crossedOff: true }));
  const { edit, onRemote } = await device();
  await edit((g) => {
    g.threatList = [threat('a', { instinct: 'to spread' }), threat('c', { crossedOff: false }), threat('d')];
  });
  expect(stored()).toEqual([
    { ...threat('a'), instinct: 'to spread', order: 0 },
    { ...threat('c'), order: 2 },
    { ...threat('d'), order: 3 },
  ]);
  expect([setDoc, updateDoc, deleteDoc].map((write) => vi.mocked(write).mock.calls.length)).toEqual([1, 2, 1]);
  await edit(() => {});
  expect(updateDoc).toHaveBeenCalledTimes(2);
  expect(onRemote).not.toHaveBeenCalled();
});

it('gives a threat that Undo brings back its old place', async () => {
  seed(threat('a'), threat('b'));
  const { edit } = await device();
  await edit((g) => void g.threatList!.shift());
  await edit((g) => void g.threatList!.unshift(threat('a')));
  expect(stored()).toEqual([
    { ...threat('a'), order: 0 },
    { ...threat('b'), order: 1 },
  ]);
});

it('takes in the threats and the text of another device, and keeps its own', async () => {
  seed(threat('a'));
  const [one, two] = [await device(), await device()];
  await two.edit((g) => {
    g.threatList!.push(threat('b'));
    g.threatList![0]!.stakes = 'The mill';
    g.iWonder = 'Who?';
  });
  await one.edit((g) => void (g.threatList![0]!.instinct = 'to spread'));
  expect(one.page().iWonder).toBe('Who?');
  for (const d of [one, two])
    expect(d.page().threatList).toEqual([threat('a', { stakes: 'The mill', instinct: 'to spread' }), threat('b')]);
  await one.edit((g) => void g.threatList!.pop());
  expect(names(two.page())).toEqual(['a']);
  one.stop();
  await two.edit((g) => void (g.iWonder = 'Why?'));
  expect(one.page().iWonder).toBe('Who?');
});

it('sends a refused threat again with the next change', async () => {
  seed();
  const { edit } = await device();
  vi.mocked(setDoc).mockRejectedValueOnce(new Error('denied'));
  await expect(edit((g) => void (g.threatList = [threat('a')]))).rejects.toThrow('denied');
  await edit((g) => void (g.iWonder = 'Who?'));
  expect(stored()).toEqual([{ ...threat('a'), order: 0 }]);
});
