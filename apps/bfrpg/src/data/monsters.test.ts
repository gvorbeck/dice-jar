import { describe, it, expect } from 'vitest';
import monsters from './monsters.json';

describe('monsters.json', () => {
  // The bestiary reads each variant as [name, stats]; a lone stats object crashes the game sheet. Some entries have none.
  // The Rust Monster has one unnamed variant (Core Rules p. 139).
  it('gives every variant a name, empty or not, and its stats', () => {
    const bad = monsters.filter(
      (m) => !(m.variants ?? []).every((v) => v.length === 2 && typeof v[0] === 'string' && typeof v[1] === 'object'),
    );
    expect(bad.map((m) => m.name)).toEqual([]);
  });
});
