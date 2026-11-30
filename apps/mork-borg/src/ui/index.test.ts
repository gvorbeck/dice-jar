import { describe, expect, it } from 'vitest';
import { readAmount } from './index';

describe('readAmount', () => {
  it('takes digits, capped at the most allowed', () => {
    expect(readAmount('12', 999)).toBe(12);
    expect(readAmount('', 999)).toBe(0);
    expect(readAmount('5000', 999)).toBe(999);
  });
  it('refuses a decimal or a sign instead of running the digits together', () => {
    expect(readAmount('1.5', 999)).toBeNull();
    expect(readAmount('-2', 999)).toBeNull();
    expect(readAmount('2,50', 999)).toBeNull();
  });
});
