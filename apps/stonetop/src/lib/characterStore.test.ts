import { beforeEach, expect, it, vi } from 'vitest';
import { firestoreMockModule, firestoreStore } from '@/test/firestoreMock';
import { doc, runTransaction, updateDoc } from 'firebase/firestore';
import type { Paths } from '@dice-jar/app';
import type { CharacterData } from '@/model';
import type { Sheet } from '../character';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());
const { characterStore } = await import('./characterStore');
const { payBurn } = await import('./payBurn');

const PATH = 'games/g1/characters/wynn';
const paths = { ref: (g: string, id: string) => doc({} as never, 'games', g, 'characters', id) } as unknown as Paths;
const seed = (data: CharacterData = {}, more = {}) => {
  firestoreStore.set('games/g1', { name: 'Winter', schemaVersion: 2 });
  firestoreStore.set(PATH, { id: 'wynn', name: 'Wynn', playbook: 'fox', level: 1, order: 3, data, ...more });
};
const stored = () => firestoreStore.get(PATH)!['data'] as CharacterData;
const followers = () => stored().playbookFeatures?.followers;

/** One device: its page takes in what the others save, as the record page does. */
const device = async () => {
  const store = characterStore(paths);
  let page = (await store.load('g1', 'wynn'))!;
  const onRemote = vi.fn((_: Sheet, merge: (local: Sheet) => Sheet) => void (page = merge(page)));
  store.watch('g1', 'wynn', onRemote);
  return {
    onRemote,
    page: () => page,
    edit: (change: (c: Sheet) => void) => {
      page = structuredClone(page);
      change(page);
      return store.save('g1', 'wynn', page);
    },
  };
};
const addFollower = (id: string) => (c: Sheet) => void ((c.data.playbookFeatures ??= {}).followers ??= []).push({ id });
const addMinor = (id: string) => (c: Sheet) => void (c.data.arcanaMinor ??= []).push({ id, requirementsChecked: {} });
const online = (on: boolean) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(on);

beforeEach(() => {
  firestoreStore.reset();
  vi.mocked(runTransaction).mockClear();
  vi.mocked(updateDoc).mockClear();
  vi.restoreAllMocks();
});

it('says that a game or a character is not there, and does not open a damaged one', async () => {
  const store = characterStore(paths);
  expect(await store.load('g1', 'wynn')).toBeNull();
  seed();
  expect(await store.load('g1', 'nobody')).toBeNull();
  seed({}, { playbook: 'bard' });
  await expect(store.load('g1', 'wynn')).rejects.toThrow();
});

it('fills in the HP, XP and level of an older character, and saves only what the player changes', async () => {
  seed({ statHp: '' }, { level: 4 });
  const { page, edit } = await device();
  expect(page().data).toMatchObject({ statHp: '16', statXp: '0', statLevel: '4' });
  await edit((c) => void (c.data.statXp = '1'));
  expect(stored()).toEqual({ statHp: '', statXp: '1' });
  await edit((c) => void (c.name = 'Rhosyn'));
  expect(firestoreStore.get(PATH)).toMatchObject({ name: 'Rhosyn', order: 3, level: 4, playbook: 'fox' });
});

it('gives a character with no level, or a wrong ID, what the rules ask for', async () => {
  seed({}, { id: 'x', level: undefined });
  await device();
  expect(firestoreStore.get(PATH)).toMatchObject({ id: 'wynn', level: 1, order: 3 });
});

it('keeps the follower and the arcanum that two devices add at the same time, and shows all four on both', async () => {
  seed();
  const [one, two] = [await device(), await device()];
  await Promise.all(
    [one, two].map((d, i) =>
      d.edit((c) => {
        addFollower(`f${i}`)(c);
        addMinor(`${i}`)(c);
      }),
    ),
  );
  expect(followers()?.map((f) => f.id)).toEqual(['f0', 'f1']);
  expect(stored().arcanaMinor?.map((a) => a.id)).toEqual(['0', '1']);
  await vi.waitFor(() => {
    for (const { page } of [one, two]) {
      expect(page().data.playbookFeatures?.followers).toHaveLength(2);
      expect(page().data.arcanaMinor).toHaveLength(2);
    }
  });
});

it('keeps two fields that two devices change, also the first ones of a playbook', async () => {
  seed();
  const [one, two] = [await device(), await device()];
  await one.edit((c) => void ((c.data.playbookFeatures ??= {}).crewHp = '7'));
  await two.edit((c) => void ((c.data.playbookFeatures ??= {}).crewLoyalty = 1));
  await one.edit((c) => void (c.data.statArmor = '1'));
  expect(stored()).toEqual({ statArmor: '1', playbookFeatures: { crewHp: '7', crewLoyalty: 1 } });
  expect(two.page().data.statArmor).toBe('1');
  expect(one.page().data.playbookFeatures?.crewLoyalty).toBe(1);
});

it('keeps the first move that each of two devices takes', async () => {
  seed();
  const [one, two] = [await device(), await device()];
  await Promise.all([
    one.edit((c) => void ((c.data.typeMoves ??= {})['fox-ambush'] = true)),
    two.edit((c) => void ((c.data.typeMoves ??= {})['fox-perceptive'] = true)),
  ]);
  expect(stored().typeMoves).toEqual({ 'fox-ambush': true, 'fox-perceptive': true });
});

it('does not hear its own save, and writes nothing when nothing changed', async () => {
  seed({ playbookFeatures: { followers: [{ id: 'a', name: 'Bran' }] } });
  const { edit, onRemote } = await device();
  await edit(() => {});
  expect(updateDoc).not.toHaveBeenCalled();
  expect(runTransaction).not.toHaveBeenCalled();
  await edit((c) => {
    c.data.statHp = '9';
    c.data.playbookFeatures!.followers![0]!.hp = '3';
  });
  await edit(addMinor('7'));
  expect(followers()).toEqual([{ id: 'a', name: 'Bran', hp: '3' }]);
  expect(onRemote).not.toHaveBeenCalled();
});

it('gives an older follower an ID, so that two devices can change two of them', async () => {
  seed({ playbookFeatures: { followers: [{ name: 'Bran' }, { name: 'Rex' }] as never } });
  const [one, two] = [await device(), await device()];
  await one.edit((c) => void (c.data.playbookFeatures!.followers![0]!.hp = '3'));
  await two.edit((c) => void (c.data.playbookFeatures!.followers![1]!.hp = '5'));
  expect(followers()).toMatchObject([
    { name: 'Bran', hp: '3' },
    { name: 'Rex', hp: '5' },
  ]);
});

it('takes the followers away with their insert', async () => {
  seed({ inserts: ['Followers'], playbookFeatures: { crewHp: '7', followers: [{ id: 'a' }] } });
  const { edit } = await device();
  await edit((c) => {
    c.data.inserts = [];
    delete c.data.playbookFeatures!.followers;
  });
  expect(stored()).toEqual({ inserts: [], playbookFeatures: { crewHp: '7' } });
});

it('keeps the inserts that two devices add', async () => {
  seed();
  const [one, two] = [await device(), await device()];
  await one.edit((c) => void (c.data.inserts = ['Ghost']));
  await two.edit((c) => void (c.data.inserts = [...(c.data.inserts ?? []), 'Thrall']));
  expect(stored().inserts).toEqual(['Ghost', 'Thrall']);
});

it('puts each follower change in the queue at once without a connection, so that a closed tab loses none', async () => {
  seed();
  const { edit } = await device();
  online(false);
  vi.mocked(updateDoc).mockClear();
  const real = vi.mocked(updateDoc).getMockImplementation()!;
  const silent = ((...args: Parameters<typeof updateDoc>) => (void real(...args), new Promise(() => {}))) as typeof updateDoc; // no answer
  vi.mocked(updateDoc).mockImplementationOnce(silent).mockImplementationOnce(silent);
  void edit(addFollower('a'));
  void edit(addFollower('b'));
  await vi.waitFor(() => expect(followers()?.map((f) => f.id)).toEqual(['a', 'b']));
  expect(runTransaction).not.toHaveBeenCalled();
});

it('queues a follower when the connection goes in the middle of the save', async () => {
  seed();
  const { edit } = await device();
  vi.mocked(runTransaction).mockRejectedValueOnce(Object.assign(new Error('offline'), { code: 'unavailable' }));
  await edit(addFollower('a'));
  expect(followers()).toEqual([{ id: 'a' }]);
});

it('keeps to the queue until the server has what waits in it, also when the connection is back', async () => {
  seed();
  const { edit } = await device();
  online(false);
  const real = vi.mocked(updateDoc).getMockImplementation()!;
  let answer = () => {};
  vi.mocked(updateDoc).mockImplementationOnce(
    ((...args: Parameters<typeof updateDoc>) => (void real(...args), new Promise<void>((done) => (answer = done)))) as typeof updateDoc,
  );
  const first = edit(addFollower('a'));
  await vi.waitFor(() => expect(followers()).toHaveLength(1));
  online(true);
  await edit(addFollower('b'));
  expect(runTransaction).not.toHaveBeenCalled();
  answer();
  await first;
  await edit(addFollower('c'));
  expect(runTransaction).toHaveBeenCalledTimes(1);
  expect(followers()?.map((f) => f.id)).toEqual(['a', 'b', 'c']);
});

it('sends a queued follower again after the server refused it', async () => {
  seed();
  const { edit, page } = await device();
  online(false);
  vi.mocked(updateDoc).mockRejectedValueOnce(new Error('denied'));
  await expect(edit(addFollower('a'))).rejects.toThrow('denied');
  expect(page().data.playbookFeatures?.followers).toHaveLength(1);
  await edit(addFollower('b'));
  expect(followers()?.map((f) => f.id)).toEqual(['a', 'b']);
});

// Burn Brightly: Book 1, p. 231.
it('pays for Burn Brightly on the server, and refuses it when the XP is not there', async () => {
  seed({ statXp: '9', statLevel: '1' });
  const { page } = await device();
  await payBurn('g1', 'wynn', '9');
  expect(stored().statXp).toBe('7');
  await vi.waitFor(() => expect(page().data.statXp).toBe('7'));
  await expect(payBurn('g1', 'wynn', '7')).rejects.toThrow('Not enough XP');
  expect(stored().statXp).toBe('7');
});

it('waits for the XP that the page did not save yet, and does not take XP that another device spent', async () => {
  vi.useFakeTimers();
  seed({ statXp: '3', statLevel: '1' });
  const paid = payBurn('g1', 'wynn', '8');
  await vi.advanceTimersByTimeAsync(100);
  seed({ statXp: '8', statLevel: '1' });
  await vi.advanceTimersByTimeAsync(1500);
  await paid;
  expect(stored().statXp).toBe('6');
  const late = expect(payBurn('g1', 'wynn', '8')).rejects.toThrow('The XP changed');
  await vi.advanceTimersByTimeAsync(10_000);
  await late;
  expect(stored().statXp).toBe('6');
  vi.useRealTimers();
});
