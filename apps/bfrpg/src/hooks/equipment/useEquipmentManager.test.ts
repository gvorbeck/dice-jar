import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, fireEvent, screen } from '@testing-library/react';
import { createMockCharacter, createMockEquipment, createMockAbilityScores, ToastWrapper } from '@/test/helpers';
import { getCarryingCapacity } from '@/utils';
import { useEquipmentManager } from './useEquipmentManager';

const strength = (value: number, modifier: number) => createMockAbilityScores({ strength: { value, modifier } });
const withStrength = (race: string, modifier: number) => createMockCharacter({ race, abilities: strength(10, modifier) });
const capacity = (race: string, modifier: number) => getCarryingCapacity(withStrength(race, modifier));

// Carrying Capacity, Core Rules p. 42: [Strength modifier, light, heavy] for Dwarf, Elf and Human, then for Halfling.
// Strength 3 is -3, 4-5 is -2, 6-8 is -1, 9-12 is 0, 13-15 is +1, 16-17 is +2, and 18 is +3.
const HUMAN = [[-3, 25, 60], [-2, 35, 90], [-1, 50, 120], [0, 60, 150], [1, 65, 165], [2, 70, 180], [3, 80, 195]] as const; // prettier-ignore
const HALFLING = [[-3, 20, 40], [-2, 30, 60], [-1, 40, 80], [0, 50, 100], [1, 55, 110], [2, 60, 120], [3, 65, 130]] as const; // prettier-ignore

describe('getCarryingCapacity (Core Rules p. 42)', () => {
  it.each(HUMAN)('a human with Strength modifier %i carries %i light and %i heavy', (modifier, light, heavy) => {
    expect(capacity('human', modifier)).toEqual({ light, heavy });
  });

  it.each(HALFLING)('a halfling with Strength modifier %i carries %i light and %i heavy', (modifier, light, heavy) => {
    expect(capacity('halfling', modifier)).toEqual({ light, heavy });
  });

  it('gives Elves and Dwarves the human figures', () => {
    expect(capacity('elf', 1)).toEqual({ light: 65, heavy: 165 });
    expect(capacity('dwarf', -2)).toEqual({ light: 35, heavy: 90 });
  });
});

const rope = createMockEquipment({ name: 'Rope', weight: 10, amount: 1 });
const setup = (equipment = [rope], overrides = {}) => {
  const onEquipmentChange = vi.fn();
  const character = createMockCharacter({ equipment, ...overrides });
  const { result } = renderHook(() => useEquipmentManager(character, onEquipmentChange), { wrapper: ToastWrapper });
  return { result, onEquipmentChange, last: () => onEquipmentChange.mock.lastCall![0] };
};

describe('useEquipmentManager inventory', () => {
  it('adds a new item, and adds to the amount of one already carried', () => {
    const { result, last } = setup();
    act(() => result.current.addEquipmentToInventory(createMockEquipment({ name: 'Torch', amount: 0 })));
    expect(last().map((i: { name: string; amount: number }) => [i.name, i.amount])).toEqual([['Rope', 1], ['Torch', 1]]); // prettier-ignore
    act(() => result.current.addEquipmentToInventory(createMockEquipment({ name: 'Rope', amount: 2 })));
    expect(last()[0].amount).toBe(3);
  });

  it('takes one from a stack, and removes a single item', () => {
    const { result, last } = setup([{ ...rope, amount: 3 }, createMockEquipment({ name: 'Torch', amount: 1 })]);
    act(() => result.current.removeEquipmentFromInventory(0));
    expect(last()[0].amount).toBe(2);
    act(() => result.current.removeEquipmentFromInventory(1));
    expect(last().map((i: { name: string }) => i.name)).toEqual(['Rope']);
  });

  it('changes an item in place, and ignores a place that is empty', () => {
    const { result, last, onEquipmentChange } = setup();
    act(() => result.current.updateEquipmentInInventory(0, { amount: 5 }));
    expect(last()[0]).toMatchObject({ name: 'Rope', amount: 5 });
    onEquipmentChange.mockClear();
    act(() => result.current.updateEquipmentInInventory(9, { amount: 5 }));
    act(() => result.current.removeEquipmentFromInventory(9));
    expect(onEquipmentChange).not.toHaveBeenCalled();
  });

  it('wears one armor and one shield at a time', () => {
    const leather = createMockEquipment({ name: 'Leather', category: 'armor', AC: 13, wearing: true });
    const chain = createMockEquipment({ name: 'Chain', category: 'armor', AC: 15 });
    const shield = createMockEquipment({ name: 'Shield', category: 'shields', AC: '+1', wearing: true });
    const buckler = createMockEquipment({ name: 'Buckler', category: 'shields', AC: '+1' });
    const { result, last } = setup([leather, chain, shield, buckler]);
    act(() => result.current.toggleWearing(1));
    expect(last().map((i: { wearing?: boolean }) => !!i.wearing)).toEqual([false, true, true, false]);
    act(() => result.current.toggleWearing(3));
    expect(last().map((i: { wearing?: boolean }) => !!i.wearing)).toEqual([true, false, false, true]);
    act(() => result.current.toggleWearing(0));
    expect(last()[0].wearing).toBe(false);
  });

  it('wears an item with an AC bonus with the armor and shield on', () => {
    const chain = createMockEquipment({ name: 'Chain Mail', category: 'armor', AC: 15, wearing: true });
    const shield = createMockEquipment({ name: 'Shield', category: 'shields', AC: '+1', wearing: true });
    const ring = createMockEquipment({ name: 'Ring of Protection +2', category: 'other', acBonus: 2 });
    const { result, last } = setup([chain, shield, ring]);
    act(() => result.current.toggleWearing(2));
    expect(last().map((i: { wearing?: boolean }) => !!i.wearing)).toEqual([true, true, true]);
  });

  it('does not wear what is not wearable', () => {
    const { result, onEquipmentChange } = setup();
    act(() => result.current.toggleWearing(0));
    expect(onEquipmentChange).not.toHaveBeenCalled();
  });
});

// The sheet gets its character from a live listener, so after each change the test hands the hook the saved result.
const withListener = (equipment: ReturnType<typeof createMockEquipment>[]) => {
  const onEquipmentChange = vi.fn();
  const character = createMockCharacter({ equipment });
  const { result, rerender } = renderHook(({ c }) => useEquipmentManager(c, onEquipmentChange), {
    wrapper: ToastWrapper,
    initialProps: { c: character },
  });
  const saved = () => onEquipmentChange.mock.lastCall![0] as ReturnType<typeof createMockEquipment>[];
  const listen = (equipment: ReturnType<typeof createMockEquipment>[]) => rerender({ c: { ...character, equipment } });
  const undo = () => act(() => void fireEvent.click(screen.getByRole('button', { name: 'Undo' })));
  return { result, saved, listen, undo };
};

describe('Undo after a removal', () => {
  const torch = createMockEquipment({ name: 'Torch', amount: 1 });
  const sack = createMockEquipment({ name: 'Sack', amount: 1 });

  it('puts a removed item back where it was, keeping a change made since', () => {
    const { result, saved, listen, undo } = withListener([rope, torch, sack]);
    act(() => result.current.removeEquipmentFromInventory(1));
    expect(saved().map((i) => i.name)).toEqual(['Rope', 'Sack']);

    listen([rope, { ...sack, amount: 2 }]);
    undo();
    expect(saved().map((i) => [i.name, i.amount])).toEqual([['Rope', 1], ['Torch', 1], ['Sack', 2]]); // prettier-ignore
  });

  it('gives back one unit of a stack, keeping a change made since', () => {
    const { result, saved, listen, undo } = withListener([{ ...rope, amount: 3 }, torch]);
    act(() => result.current.removeEquipmentFromInventory(0));
    expect(saved()[0]!.amount).toBe(2);

    listen([{ ...rope, amount: 5 }, torch]);
    undo();
    expect(saved()[0]!.amount).toBe(6);
  });

  it('brings back a stack unit as a single item when the row was removed since', () => {
    const { result, saved, listen, undo } = withListener([{ ...rope, amount: 2 }, torch]);
    act(() => result.current.removeEquipmentFromInventory(0));
    listen([torch]);
    undo();
    expect(saved().map((i) => [i.name, i.amount])).toEqual([['Torch', 1], ['Rope', 1]]); // prettier-ignore
  });
});

describe('useEquipmentManager buying', () => {
  const wallet = (gold: number) => ({ currency: { platinum: 0, gold, electrum: 0, silver: 0, copper: 0 } });
  const dagger = createMockEquipment({ name: 'Dagger', costValue: 2, costCurrency: 'gp', amount: 1 });
  const calls = (onEquipmentChange: ReturnType<typeof vi.fn>) => onEquipmentChange.mock.lastCall!;

  it('takes the cost from gold and saves the item and the gold together', () => {
    const { result, onEquipmentChange } = setup([rope], wallet(10));
    act(() => result.current.buyEquipment(dagger));
    const [equipment, currency] = calls(onEquipmentChange);
    expect(equipment.map((i: { name: string }) => i.name)).toEqual(['Rope', 'Dagger']);
    expect(currency.gold).toBe(8);
  });

  it('charges for every unit of the amount', () => {
    const { result, onEquipmentChange } = setup([rope], wallet(10));
    act(() => result.current.buyEquipment({ ...dagger, amount: 3 }));
    expect(calls(onEquipmentChange)[1].gold).toBe(4);
  });

  it('pays a cost in silver as part of a gold piece (Core Rules p. 10: 1 gp = 10 sp)', () => {
    const { result, onEquipmentChange } = setup([rope], wallet(10));
    act(() => result.current.buyEquipment(createMockEquipment({ name: 'Rations', costValue: 5, costCurrency: 'sp', amount: 1 })));
    expect(calls(onEquipmentChange)[1]).toMatchObject({ gold: 9, silver: 5 });
  });

  it('buys nothing when the gold is not enough', () => {
    const { result, onEquipmentChange } = setup([rope], wallet(1));
    act(() => result.current.buyEquipment(dagger));
    expect(onEquipmentChange).not.toHaveBeenCalled();
  });

  it('leaves the gold alone when an item is added without buying', () => {
    const { result, onEquipmentChange } = setup([rope], wallet(10));
    act(() => result.current.addEquipmentToInventory(dagger));
    expect(calls(onEquipmentChange)).toHaveLength(1);
  });
});

describe('with no character', () => {
  it('does nothing', () => {
    const { result } = renderHook(() => useEquipmentManager(undefined), { wrapper: ToastWrapper });
    expect(() => result.current.toggleWearing(0)).not.toThrow();
  });
});
