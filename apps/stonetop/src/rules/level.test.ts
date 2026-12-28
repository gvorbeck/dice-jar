import { describe, expect, it } from 'vitest';
import { levelOf, xpToLevel } from './level';

describe('level', () => {
  it('costs 6 XP and twice the current level (Book 1, pp. 53 and 81)', () => {
    expect([1, 2, 9].map(xpToLevel)).toEqual([8, 10, 24]);
  });
  it('is the text of the Stats section, or the number of an older character', () => {
    expect(levelOf({ level: 1, data: { statLevel: '3' } })).toBe(3);
    expect(levelOf({ level: 2, data: {} })).toBe(2);
  });
});
