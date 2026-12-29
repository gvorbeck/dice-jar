import { expect, it } from 'vitest';
import { mergeLists } from './listById';

const row = (id: string, name = id, more = {}) => ({ id, name, ...more });

it('keeps what each side added, changed and removed', () => {
  const base = [row('a'), row('b'), row('c')];
  const mine = [row('a', 'Mara'), row('c'), row('d')]; // changed a, removed b, added d
  const theirs = [row('a', 'a', { notes: 'smith' }), row('b'), row('e')]; // changed a, removed c, added e
  expect(mergeLists(base, mine, theirs)).toEqual([row('a', 'Mara', { notes: 'smith' }), row('e'), row('d')]);
});

it('keeps the stored order, and puts new rows last', () => {
  const base = [row('b'), row('a')];
  expect(mergeLists(base, [row('a'), row('b'), row('new')], base).map((x) => x.id)).toEqual(['b', 'a', 'new']);
});

it('keeps a row that one side changed and the other removed', () => {
  expect(mergeLists([row('a')], [row('a', 'Mara')], [])).toEqual([row('a', 'Mara')]);
  expect(mergeLists([row('a')], [], [row('a', 'Mara')])).toEqual([]);
});

it('puts a row that Undo brings back in its old place, and a new one last', () => {
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => ({ id })) as [{ id: string }, { id: string }, { id: string }, { id: string }];
  expect(mergeLists([b], [a, b], [b, c])).toEqual([a, b, c]);
  expect(mergeLists([a], [a, b, d], [a, c])).toEqual([a, c, b, d]);
  expect(mergeLists([c], [a, b, c], [c])).toEqual([a, b, c]);
});

it('merges a list inside a row by ID too', () => {
  const lamp = (...values: number[]) => [{ id: 'lamp', parts: values.map((value, i) => ({ id: `p${i}`, value })) }];
  expect(mergeLists(lamp(0, 0), lamp(1, 0), lamp(0, 2))).toEqual(lamp(1, 2));
  expect(mergeLists(lamp(0, 0), lamp(0, 0, 3), lamp(0))).toEqual([{ id: 'lamp', parts: [lamp(0)[0]!.parts[0], { id: 'p2', value: 3 }] }]);
});
