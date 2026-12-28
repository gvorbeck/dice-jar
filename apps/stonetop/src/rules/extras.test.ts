import { describe, expect, it } from 'vitest';
import { EXTRAS } from './extras';

const all = Object.values(EXTRAS).flat();

describe('extras', () => {
  it('has the store key of each section once, because the key is also the ID of the section', () => {
    const keys = all.map((x) => x.featureKey);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it.each(all)('$title: each item has its own ID, and `needs` names one of them', ({ groups }) => {
    const ids = groups.flatMap((g) => g.items.map((x) => x.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const { needs } of groups) if (needs) expect(ids).toContain(needs);
  });
});
