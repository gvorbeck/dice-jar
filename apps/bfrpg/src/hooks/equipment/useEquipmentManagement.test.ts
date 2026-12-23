import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, fireEvent, screen } from '@testing-library/react';
import { createMockCharacter, createMockEquipment, ToastWrapper } from '@/test/helpers';
import { useEquipmentManagement } from './useEquipmentManagement';

const rope = createMockEquipment({ name: 'Rope', costValue: 2, costCurrency: 'gp', weight: 5, amount: 1 });
const setup = (overrides = {}) => {
  const onCharacterChange = vi.fn();
  const character = createMockCharacter({ currency: { gold: 10 }, equipment: [], ...overrides });
  const { result, rerender } = renderHook(({ c }) => useEquipmentManagement(c, onCharacterChange), {
    wrapper: ToastWrapper,
    initialProps: { c: character },
  });
  const last = () => onCharacterChange.mock.lastCall![0];
  const listen = (next: object) => rerender({ c: { ...character, ...next } }); // what the wizard hands back after a change
  const undo = () => act(() => void fireEvent.click(screen.getByRole('button', { name: 'Undo' })));
  return { result, onCharacterChange, last, listen, undo };
};

describe('useEquipmentManagement', () => {
  it('starts from the gold the character has, or nothing yet', () => {
    expect(setup().result.current.startingGold).toBe(10);
    expect(setup({ currency: { gold: 0 } }).result.current.startingGold).toBeUndefined();
  });

  it('sets the gold from a roll', () => {
    const { result, last } = setup({ currency: { gold: 0 } });
    act(() => result.current.handleGoldRoll(60));
    expect(last().currency.gold).toBe(60);
    expect(result.current.startingGold).toBe(60);
    act(() => result.current.handleGoldRoll(undefined));
    expect(last().currency.gold).toBe(0);
  });

  it('replaces all the coins with a new roll, so change from earlier purchases does not stay', () => {
    const { result, last } = setup({ currency: { gold: 0, silver: 7 } });
    expect(result.current.startingGold).toBe(0);
    act(() => result.current.handleGoldRoll(100));
    expect(last().currency).toMatchObject({ gold: 100, silver: 0, copper: 0 });
  });

  it('buys an item, taking its price from the gold', () => {
    const { result, last } = setup();
    act(() => result.current.handleEquipmentAdd(rope));
    expect(last().currency.gold).toBe(8);
    expect(last().equipment).toEqual([expect.objectContaining({ name: 'Rope', amount: 1 })]);
    expect(result.current.startingGold).toBe(8);
  });

  it('adds one to an item already carried', () => {
    const { result, last } = setup({ equipment: [{ ...rope, amount: 2 }] });
    act(() => result.current.handleEquipmentAdd(rope));
    expect(last().equipment).toEqual([expect.objectContaining({ name: 'Rope', amount: 3 })]);
    expect(last().currency.gold).toBe(8);
  });

  it('refuses what the character cannot afford', () => {
    const { result, onCharacterChange } = setup({ currency: { gold: 1 } });
    act(() => result.current.handleEquipmentAdd(rope));
    expect(onCharacterChange).not.toHaveBeenCalled();
  });

  it('gives back the price in the item currency when one is removed', () => {
    const silverRing = createMockEquipment({ name: 'Ring', costValue: 5, costCurrency: 'sp', amount: 2 });
    const { result, last } = setup({ currency: { gold: 3, silver: 1 }, equipment: [silverRing] });
    act(() => result.current.handleEquipmentRemove('Ring'));
    expect(last().currency).toMatchObject({ gold: 3, silver: 6 });
    expect(last().equipment).toEqual([expect.objectContaining({ name: 'Ring', amount: 1 })]);
  });

  it('removes the last one from the list and refunds gold', () => {
    const { result, last } = setup({ equipment: [rope] });
    act(() => result.current.handleEquipmentRemove('Rope'));
    expect(last().equipment).toEqual([]);
    expect(last().currency.gold).toBe(12);
    expect(result.current.startingGold).toBe(12);
  });

  it('Undo takes one unit back and charges the same currency the removal refunded', () => {
    const silverRing = createMockEquipment({ name: 'Ring', costValue: 5, costCurrency: 'sp', amount: 2 });
    const { result, last, listen, undo } = setup({ currency: { gold: 3, silver: 1 }, equipment: [silverRing] });
    act(() => result.current.handleEquipmentRemove('Ring'));
    listen({ currency: { gold: 3, silver: 6 }, equipment: [{ ...silverRing, amount: 1 }] });
    undo();
    expect(last().currency).toMatchObject({ gold: 3, silver: 1 });
    expect(last().equipment).toEqual([expect.objectContaining({ name: 'Ring', amount: 2 })]);
  });

  it('Undo puts a removed last item back, takes its price from the gold, and updates the starting gold', () => {
    const { result, last, listen, undo } = setup({ equipment: [rope] });
    act(() => result.current.handleEquipmentRemove('Rope'));
    listen({ currency: { gold: 12 }, equipment: [] });
    undo();
    expect(last().equipment).toEqual([expect.objectContaining({ name: 'Rope', amount: 1 })]);
    expect(last().currency.gold).toBe(10);
    expect(result.current.startingGold).toBe(10);
  });

  it('Undo gives back the same coins when the refunded ones are still there', () => {
    const chain = createMockEquipment({ name: 'Chain', costValue: 10, costCurrency: 'sp', amount: 1 });
    const { result, last, listen, undo } = setup({ currency: { gold: 5 }, equipment: [chain] });
    act(() => result.current.handleEquipmentRemove('Chain'));
    listen({ currency: { gold: 5, silver: 10 }, equipment: [] });
    undo();
    expect(last().currency).toMatchObject({ gold: 5, silver: 0 });
  });

  it('Undo takes the refund from any coins when a later purchase used the ones refunded', () => {
    const silverRing = createMockEquipment({ name: 'Ring', costValue: 5, costCurrency: 'sp', amount: 1 });
    const { result, last, listen, undo } = setup({ currency: { gold: 3 }, equipment: [silverRing] });
    act(() => result.current.handleEquipmentRemove('Ring'));
    listen({ currency: { gold: 3, silver: 1 }, equipment: [] }); // 4 of the 5 refunded silver are spent since
    undo();
    expect(last().currency).toMatchObject({ gold: 2, silver: 6 });
  });

  it('Undo does nothing, and says so, when the purse can no longer cover the refund', () => {
    const { result, onCharacterChange, listen, undo } = setup({ equipment: [rope] });
    act(() => result.current.handleEquipmentRemove('Rope'));
    listen({ currency: { gold: 1 }, equipment: [] }); // spent since
    onCharacterChange.mockClear();
    undo();
    expect(onCharacterChange).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Not enough money to undo removing Rope.');
  });

  it('ignores removing something not carried', () => {
    const { result, onCharacterChange } = setup();
    act(() => result.current.handleEquipmentRemove('Nothing'));
    expect(onCharacterChange).not.toHaveBeenCalled();
  });

  it('counts weight and value without items that are all gone', () => {
    const { result } = setup({ equipment: [{ ...rope, amount: 3 }, createMockEquipment({ name: 'Gone', amount: 0, weight: 50 })] });
    expect(result.current.cleanedEquipment).toHaveLength(1);
    expect(result.current.totalWeight).toBe(15);
    expect(result.current.totalValue).toBe(6);
  });

  it('describes what the character has left', () => {
    expect(setup({ equipment: [rope] }).result.current.getStatusMessage()).toMatch(/^1 items, .* remaining$/);
    expect(setup().result.current.getStatusMessage()).toMatch(/ available$/);
    expect(setup({ currency: { gold: 0 } }).result.current.getStatusMessage()).toBe('');
  });

  // Core Rules, p. 8: a Magic-User's first spells are written in a spellbook from their master.
  it('keeps the automatic spellbook of a Magic-User, which would come back and double on Undo', () => {
    const spellbook = createMockEquipment({ name: 'Spellbook (128 pages)', costValue: 0, amount: 1 });
    const { result, onCharacterChange } = setup({ class: 'magic-user', equipment: [spellbook] });
    act(() => result.current.handleEquipmentRemove('Spellbook (128 pages)'));
    expect(onCharacterChange).not.toHaveBeenCalled();
    expect(screen.getAllByText('A Magic-User keeps the spellbook.').length).toBeGreaterThan(0);
  });

  it('shows no starting gold when a free item is removed before any roll', () => {
    const free = createMockEquipment({ name: 'Map', costValue: 0, amount: 1 });
    const { result, undo } = setup({ currency: { gold: 0 }, equipment: [free] });
    act(() => result.current.handleEquipmentRemove('Map'));
    expect(result.current.startingGold).toBeUndefined();
    undo();
    expect(result.current.startingGold).toBeUndefined();
  });

  it('leaves whole coins after the Undo of an item with a fraction of a gold piece', () => {
    const chalk = createMockEquipment({ name: 'Chalk', costValue: 0.5, costCurrency: 'gp', amount: 1 });
    const { result, last, listen, undo } = setup({ equipment: [chalk] });
    act(() => result.current.handleEquipmentRemove('Chalk'));
    listen(last());
    undo();
    expect(last().currency).toMatchObject({ gold: 10, silver: 0, copper: 0 });
  });

  // Core Rules, p. 10: the items are bought with the money of the roll, so a new roll takes them back.
  it('removes the bought items on a new roll, and keeps the spellbook', () => {
    const spellbook = createMockEquipment({ name: 'Spellbook (128 pages)', costValue: 0, amount: 1 });
    const { result, last } = setup({ equipment: [spellbook, rope] });
    act(() => result.current.handleGoldRoll(100));
    expect(last().equipment).toEqual([spellbook]);
    expect(last().currency.gold).toBe(100);
  });

  it('removes a bought spellbook too, and keeps one free copy', () => {
    const merged = createMockEquipment({ name: 'Spellbook (128 pages)', costValue: 0, amount: 2 });
    const bought = createMockEquipment({ name: 'Spellbook (128 pages)', costValue: 25, amount: 1 });
    for (const [held, kept] of [
      [merged, [{ ...merged, amount: 1 }]],
      [bought, []],
    ] as const) {
      const { result, last } = setup({ equipment: [held] });
      act(() => result.current.handleGoldRoll(100));
      expect(last().equipment).toEqual(kept);
    }
  });

  it('gives the items and the money back with Undo', () => {
    const { result, last, listen, undo } = setup({ equipment: [rope] });
    act(() => result.current.handleGoldRoll(100));
    listen(last());
    undo();
    expect(last().equipment).toEqual([rope]);
    expect(last().currency.gold).toBe(10);
  });

  it('keeps the items when the gold box is emptied', () => {
    const { result, last } = setup({ equipment: [rope] });
    act(() => result.current.handleGoldRoll(0));
    expect(last().equipment).toEqual([rope]);
  });
});
