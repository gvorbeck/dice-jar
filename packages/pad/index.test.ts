import { describe, it, expect } from 'vitest';
import { pad } from './index';

describe('pad', () => {
  it('writes a whole number with leading zeros up to a width, and leaves a longer one whole', () => {
    expect(pad(3, 2)).toBe('03');
    expect(pad(12, 2)).toBe('12');
    expect(pad(1234, 6)).toBe('001234');
    expect(pad(123, 2)).toBe('123');
  });
});
