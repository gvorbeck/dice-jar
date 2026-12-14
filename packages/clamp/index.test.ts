import { describe, it, expect } from 'vitest';
import { clamp } from './index';

describe('clamp', () => {
  it('keeps a number between its limits', () => {
    expect(clamp(5, 0, 9)).toBe(5);
    expect(clamp(-2, 0, 9)).toBe(0);
    expect(clamp(12, 0, 9)).toBe(9);
    expect(clamp(3, 3, 3)).toBe(3);
  });
});
