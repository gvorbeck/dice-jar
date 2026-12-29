import { expect, it } from 'vitest';
import { freeRoll } from './freeRoll';

it('names the dice and gives the total', () => {
  expect(freeRoll({ notation: '2d6+1', breakdown: '[6, 6] + 1', total: 13 })).toEqual({
    label: '2d6+1',
    detail: '[6, 6] + 1 = 13',
    total: 13,
  });
});
it('gives a total that is too large no `total`, so it is not logged', () => {
  const r = freeRoll({ notation: '99999999+1', breakdown: '99999999 + 1', total: 100_000_000 });
  expect(r.label).toBe('Dice');
  expect(r.total).toBeUndefined();
});
