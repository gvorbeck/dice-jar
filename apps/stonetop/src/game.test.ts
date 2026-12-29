import { expect, it, vi } from 'vitest';
import { firestoreMockModule, firestoreStore } from '@/test/firestoreMock';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());

import { game } from './game';

const [character] = game.records;
const card = (stored: object) => character!.card(stored, stored);

it('gives a card the level that the sheet shows, and a name to a character without one', () => {
  expect(card({ name: 'Wynn', playbook: 'fox', level: 1, data: { statLevel: '3' } })).toEqual({
    title: 'Wynn',
    lines: ['The Fox · Level 3'],
  });
  expect(card({ name: ' ', playbook: 'fox', level: 2 })).toEqual({ title: 'The Fox', lines: ['The Fox · Level 2'] });
  expect(card({ playbook: 'gone' })).toEqual({ title: 'gone', lines: ['gone · Level 1'] });
});

it('reads only a game in the shape of now, and makes one in it', () => {
  expect(game.doc!.fresh()).toEqual({ name: '', characters: [], schemaVersion: 2 });
  expect(game.doc!.readable(game.doc!.fresh())).toBe(true);
  expect(game.doc!.readable({ name: 'Old', characters: [{ id: 'a' }] })).toBe(false);
});

it('offers the playbooks that nobody has, makes a level 1 character with its playbook as ID, and refuses a second one', async () => {
  firestoreStore.reset();
  firestoreStore.setGame('games/oak', { name: '', createdAt: 1, characters: [] });
  const { starts, empty, store } = await character!.load();
  const { create } = store({} as never);
  const free = starts([{ playbook: 'heavy' }]).map((s) => s.value);
  expect(free).toContain('fox');
  expect(free).not.toContain('heavy');
  expect(await create('oak', empty('fox'), () => {})).toBe('fox');
  expect(firestoreStore.get('games/oak/characters/fox')).toMatchObject({ id: 'fox', name: 'The Fox', playbook: 'fox', level: 1, order: 0 });
  await expect(create('oak', empty('fox'), () => {})).rejects.toThrow('The party already has The Fox.');
});
