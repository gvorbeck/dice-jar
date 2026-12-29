// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { recentIds, rememberId } from './recentIds';

describe('recentIds', () => {
  beforeEach(() => localStorage.clear());
  it('lists the last five remembered, newest first, once each', () => {
    for (const id of ['a-1', 'b-2', 'c-3', 'd-4', 'e-5', 'a-1', 'f-6']) rememberId('k', id);
    expect(recentIds('k')).toEqual(['f-6', 'a-1', 'e-5', 'd-4', 'c-3']);
  });
  it('is empty when nothing is stored or what is stored is damaged', () => {
    expect(recentIds('k')).toEqual([]);
    localStorage.setItem('k', '{not json');
    expect(recentIds('k')).toEqual([]);
    localStorage.setItem('k', '{"a":1}');
    expect(recentIds('k')).toEqual([]);
  });
});
