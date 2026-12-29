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
  expect(mergeLists(base, [row('new'), row('a'), row('b')], base).map((x) => x.id)).toEqual(['b', 'a', 'new']);
});

it('keeps a row that one side changed and the other removed', () => {
  expect(mergeLists([row('a')], [row('a', 'Mara')], [])).toEqual([row('a', 'Mara')]);
  expect(mergeLists([row('a')], [], [row('a', 'Mara')])).toEqual([]);
});
