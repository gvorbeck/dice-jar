import { beforeEach, describe, expect, it, vi } from 'vitest';
import { firestoreMockModule, firestoreStore } from '@/test/firestoreMock';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());

import { deleteDoc, getDocsFromCache, runTransaction, setDoc, writeBatch } from 'firebase/firestore';
import { addCharacter, logRoll, renameGame, reorderCharacters } from '../gameV2';
import type { Character, LoggedRoll } from '@/model';

const G = 'games/g1';
const char = (id: string, order: number) => ({ id, name: id, playbook: 'blessed', level: 1, order });
const roll = (id: string, createdAt: number): LoggedRoll => ({
  id,
  characterId: 'a',
  characterName: 'A',
  moveName: 'Fight',
  stat: 'STR',
  dice: [1],
  mod: 0,
  total: 1,
  mode: 'normal',
  band: null,
  createdAt,
});
const rejected = vi.fn();
const never = () => new Promise<never>(() => {}); // the server out of reach: a write that is queued but not answered

beforeEach(() => {
  firestoreStore.reset();
  for (const fn of [setDoc, writeBatch, deleteDoc, runTransaction, rejected]) vi.mocked(fn).mockClear();
  ['a', 'b', 'c'].forEach((id, i) => firestoreStore.set(`${G}/characters/${id}`, char(id, i)));
});

describe('writes that queue while offline', () => {
  it('adds a character and resolves before the server answers, without a transaction', async () => {
    vi.mocked(setDoc).mockImplementationOnce(never);
    await addCharacter('g1', { id: 'd', name: 'D', playbook: 'fox', level: 1 } as Character, rejected);
    expect(setDoc).toHaveBeenCalledTimes(1);
    expect(runTransaction).not.toHaveBeenCalled();
  });

  it('does not add the same id twice', async () => {
    await addCharacter('g1', { id: 'a', name: 'Again', playbook: 'fox', level: 1 } as Character, rejected);
    expect(setDoc).not.toHaveBeenCalled();
  });

  it('puts a new character at the end of the party', async () => {
    await addCharacter('g1', { id: 'd', name: 'D', playbook: 'fox', level: 1 } as Character, rejected);
    expect(firestoreStore.get(`${G}/characters/d`)).toMatchObject({ order: 3 });
  });

  it('reorders in one batch and resolves before the server answers, writing every position', async () => {
    const update = vi.fn();
    vi.mocked(writeBatch).mockImplementationOnce(() => ({ update, commit: never }) as never);
    await reorderCharacters('g1', ['b', 'a', 'c'], rejected);
    expect(writeBatch).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(3);
  });

  it('leaves no two characters in one place when another device reordered meanwhile', async () => {
    // This tab still holds [a, b, c]; another device has saved [c, a, b]; this tab now saves [b, a, c].
    const stale = firestoreStore.list(`${G}/characters`);
    ['c', 'a', 'b'].forEach((id, order) => firestoreStore.set(`${G}/characters/${id}`, char(id, order)));
    vi.mocked(getDocsFromCache).mockImplementationOnce(
      async () => ({ docs: stale.map((d) => ({ id: d.id, data: () => d.data })) }) as never,
    );
    await reorderCharacters('g1', ['b', 'a', 'c'], rejected);
    const orders = (id: string) => firestoreStore.get(`${G}/characters/${id}`)!['order'];
    expect([orders('b'), orders('a'), orders('c')]).toEqual([0, 1, 2]);
  });

  it('tries once more on the party as it is when a character was removed meanwhile, and does not report that', async () => {
    const real = vi.mocked(writeBatch).getMockImplementation()!;
    vi.mocked(writeBatch).mockImplementationOnce((...args) => {
      firestoreStore.delete(`${G}/characters/b`); // removed after the party was read, before the batch is sent
      return real(...args);
    });
    await reorderCharacters('g1', ['b', 'c', 'a'], rejected); // b is moved, so the batch names it
    await vi.waitFor(() => expect(firestoreStore.get(`${G}/characters/c`)).toMatchObject({ order: 0 }));
    expect(writeBatch).toHaveBeenCalledTimes(2);
    expect(firestoreStore.get(`${G}/characters/a`)).toMatchObject({ order: 1 });
    expect(rejected).not.toHaveBeenCalled();
  });

  it('leaves out a character of an old order that is gone', async () => {
    await reorderCharacters('g1', ['b', 'ghost', 'a', 'c'], rejected);
    const party = firestoreStore.list(`${G}/characters`).sort((x, y) => Number(x.data['order']) - Number(y.data['order']));
    expect(party.map((c) => c.id)).toEqual(['b', 'a', 'c']);
  });

  it('renames a game, and tells the caller when the server refuses it', async () => {
    firestoreStore.set(G, { name: 'Old', createdAt: 1 });
    renameGame('g1', 'New', rejected);
    await vi.waitFor(() => expect(firestoreStore.get(G)).toEqual({ name: 'New', createdAt: 1 }));
    firestoreStore.delete(G);
    renameGame('g1', 'Newer', rejected);
    await vi.waitFor(() => expect(rejected).toHaveBeenCalledTimes(1));
  });

  it('tells the caller when the server refuses an add, a reorder or a roll', async () => {
    const denied = Object.assign(new Error('denied'), { code: 'permission-denied' });
    vi.mocked(setDoc).mockRejectedValueOnce(denied);
    await addCharacter('g1', { id: 'd', name: 'D', playbook: 'fox', level: 1 } as Character, rejected);
    vi.mocked(writeBatch).mockImplementationOnce(() => ({ update: vi.fn(), commit: () => Promise.reject(denied) }) as never);
    await reorderCharacters('g1', ['c', 'b', 'a'], rejected);
    vi.mocked(setDoc).mockRejectedValueOnce(denied);
    await logRoll('g1', roll('r1', 1), rejected);
    await vi.waitFor(() => expect(rejected).toHaveBeenCalledTimes(3));
  });

  it('logs a roll and resolves before the server answers, without a transaction', async () => {
    vi.mocked(setDoc).mockImplementationOnce(never);
    await logRoll('g1', roll('r1', 1), rejected);
    expect(setDoc).toHaveBeenCalledTimes(1);
    expect(runTransaction).not.toHaveBeenCalled();
  });

  it('keeps every roll in the log', async () => {
    for (let i = 0; i < 53; i++) await logRoll('g1', roll(`r${i}`, i + 1), rejected);
    await vi.waitFor(() => expect(firestoreStore.list(`${G}/rolls`)).toHaveLength(53));
    expect(deleteDoc).not.toHaveBeenCalled();
  });
});

describe('two devices that add one playbook', () => {
  const add = () => addCharacter('g1', { id: 'fox', name: 'Fox', playbook: 'fox', level: 1 } as Character, rejected);

  it('leaves one character', async () => {
    // Both read the party before either write lands.
    vi.mocked(getDocsFromCache).mockResolvedValue({ docs: [] } as never);
    await add();
    await vi.waitFor(() => expect(firestoreStore.get(`${G}/characters/fox`)).toBeDefined());
    firestoreStore.set(`${G}/characters/fox`, { ...firestoreStore.get(`${G}/characters/fox`), name: 'The first' });
    expect(await add()).toBeUndefined();
    expect(firestoreStore.get(`${G}/characters/fox`)).toMatchObject({ name: 'The first' });
    expect(runTransaction).toHaveBeenCalledTimes(2);
    vi.mocked(getDocsFromCache).mockReset();
  });

  it('queues under a new id offline, where no transaction can run', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValueOnce(false);
    const id = await add();
    expect(firestoreStore.get(`${G}/characters/${id}`)).toMatchObject({ playbook: 'fox', id });
    expect(runTransaction).not.toHaveBeenCalled();
    expect(firestoreStore.get(`${G}/characters/fox`)).toBeUndefined();
    expect(setDoc).toHaveBeenCalledTimes(1);
  });

  it('queues when the connection is gone but the browser does not know, and gives any other failure to the caller', async () => {
    vi.mocked(runTransaction).mockRejectedValueOnce(Object.assign(new Error('gone'), { code: 'unavailable' }));
    expect(await add()).toEqual(expect.any(String));
    firestoreStore.reset();
    vi.mocked(runTransaction).mockRejectedValueOnce(Object.assign(new Error('denied'), { code: 'permission-denied' }));
    await expect(add()).rejects.toThrow('denied');
    expect(firestoreStore.list(`${G}/characters`)).toEqual([]);
  });

  it('does not hand a new character the notes of a removed one', async () => {
    firestoreStore.set(G, { notes: { fox: 'old', steading: 'kept' }, notesLocks: { fox: null } });
    expect(await add()).toBe('fox');
    expect(firestoreStore.get(G)).toEqual({ notes: { steading: 'kept' }, notesLocks: {} });
  });
});
