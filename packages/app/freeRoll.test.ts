import { afterEach, expect, it, vi } from 'vitest';
import { freeRoll } from './freeRoll';

afterEach(() => vi.restoreAllMocks());

it('rolls the notation', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.999); // every die shows its top face
  expect(freeRoll('2d6+1')).toMatchObject({ label: '2d6+1', total: 13 });
});
it.each(['nope', '99999999+1'])('gives an error no total, so it is not logged: %s', (bad) => {
  const r = freeRoll(bad);
  expect(r.label).toBe('Dice');
  expect(r.total).toBeUndefined();
});
