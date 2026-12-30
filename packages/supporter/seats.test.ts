import { expect, it } from 'vitest';
import { seatCounter } from './seats';

/** A game with these characters. */
const setUp = (...alive: string[]) => {
  let seats: Record<string, unknown> | undefined;
  const list = { get: async () => ({ docs: alive.map((id) => ({ id })) }) };
  const doc = { get: async () => ({ data: () => seats }) };
  const counter = seatCounter({
    characters: () => list,
    seats: () => doc,
    transaction: (fn) =>
      fn({
        get: (ref: { get(): Promise<never> }) => ref.get(),
        set: (_: unknown, data: Record<string, unknown>) => (seats = data),
      } as never),
  });
  return {
    make: async (id: string) => (alive.push(id), await counter.made({ gameId: 'g1', id }), seats),
    drop: async (id: string) => (alive.splice(alive.indexOf(id), 1), await counter.gone({ gameId: 'g1', id }), seats),
  };
};

it('counts the characters of a game when one is made or deleted', async () => {
  const { make, drop } = setUp('a');
  expect(await make('b')).toEqual({ held: 2, ids: ['a', 'b'] });
  expect(await drop('a')).toMatchObject({ held: 1 });
});

it('keeps a place for each deleted character, so Undo can bring them back in a game over the limit', async () => {
  const { make, drop } = setUp('a', 'b', 'c');
  await make('d');
  await drop('a');
  expect((await drop('b'))!['ids']).toEqual(['a', 'b', 'c', 'd']);
  expect(await make('b')).toEqual({ held: 3, ids: ['a', 'b', 'c', 'd'] }); // the second Undo still works
});

it('gives the places of the deleted ones up when a new character comes', async () => {
  const { make, drop } = setUp('a');
  await make('b');
  await drop('a');
  expect(await make('c')).toEqual({ held: 2, ids: ['b', 'c'] });
});

it('keeps the place of a character deleted before the first count', async () => {
  const { drop } = setUp('a', 'b');
  expect(await drop('a')).toEqual({ held: 1, ids: ['a', 'b'] });
});
