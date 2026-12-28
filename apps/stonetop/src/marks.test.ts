import { expect, it } from 'vitest';
import { editPart, editUnique } from './marks';

it('changes the shown part of a list and keeps the rest', () => {
  const [a, b, c] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }] as const;
  expect(editPart<{ id: string }>([a, b, c], [a, c], (part) => part.filter((x) => x !== a))).toEqual([b, c]);
});

it('does not put back a row that is in the list again', () => {
  const [old, again, other] = [{ id: 'a' }, { id: 'a' }, { id: 'b' }] as const;
  expect(editUnique<{ id: string }>([again], (list) => [old, ...list])).toEqual([again]);
  expect(editUnique<{ id: string }>([other], (list) => [old, ...list])).toEqual([old, other]);
  expect(editUnique<{ id: string }>([again, other], (list) => list.slice(1))).toEqual([other]);
});
