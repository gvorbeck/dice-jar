import { describe, expect, it } from 'vitest';
import equipment from './equipment/equipment.json' with { type: 'json' };
import packs from './equipment/equipmentPacks.json' with { type: 'json' };

const perGold: Record<string, number> = { gp: 1, sp: 10, cp: 100 };
const items = (pack: (typeof packs)[number]) =>
  pack.items.map(({ equipmentId, quantity }) => ({ item: equipment.find((e) => e.id === equipmentId)!, quantity }));
const sum = (pack: (typeof packs)[number], value: (item: (typeof equipment)[number]) => number) =>
  Math.round(items(pack).reduce((total, { item, quantity }) => total + value(item) * quantity, 0) * 100) / 100;

// The book prices and weighs two packs, its bonus packs (Equipment Packs p. 1).
const BOOK: Record<string, [number, number]> = { 'adventurer-pack-1': [20, 29], 'adventurer-pack-2': [10, 12] };

describe('equipment packs', () => {
  it.each(packs)('$id costs and weighs what the book says, else the sum of its items', (pack) => {
    const own = [sum(pack, (e) => e.costValue / perGold[e.costCurrency]!), sum(pack, (e) => e.weight!)];
    expect([pack.cost, pack.weight]).toEqual(BOOK[pack.id] ?? own);
  });
});
