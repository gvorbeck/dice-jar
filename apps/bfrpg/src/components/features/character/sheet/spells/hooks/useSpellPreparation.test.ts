// @vitest-environment jsdom
import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, fireEvent, screen } from '@testing-library/react';
import { createMockCharacter, ToastWrapper } from '@/test/helpers';
import { mockSpells } from '@/test/mocks/character-data';
import type { Spell } from '@/types';
import { useSpellPreparation } from './useSpellPreparation';

const spell = (name: string, preparation?: Spell['preparation']): Spell => ({
  ...mockSpells[0]!,
  name,
  ...(preparation && { preparation }),
});
const missile = spell('Magic Missile', { slotLevel: 1, slotIndex: 0 });
const sleep = spell('Sleep', { slotLevel: 1, slotIndex: 1 });
const shield = spell('Shield', { slotLevel: 1, slotIndex: 2 });

const setup = (spells: Spell[]) => {
  const onCharacterChange = vi.fn();
  const character = createMockCharacter({ spells });
  const { result, rerender } = renderHook(({ c }) => useSpellPreparation({ character: c, onCharacterChange, availableSpells: {} }), {
    wrapper: ToastWrapper,
    initialProps: { c: character },
  });
  const saved = () => (onCharacterChange.mock.lastCall![0] as { spells: Spell[] }).spells.map((s) => s.name);
  const listen = (next: Spell[]) => rerender({ c: { ...character, spells: next } }); // what the live listener hands back after a save
  const undo = () => act(() => void fireEvent.click(screen.getByRole('button', { name: 'Undo' })));
  return { result, onCharacterChange, saved, listen, undo };
};

describe('handleSpellPreparation and getPreparedSpellForSlot', () => {
  const available = { 1: [spell('Light'), spell('Sleep')] };
  const render = (spells: Spell[]) => {
    const onCharacterChange = vi.fn();
    const character = createMockCharacter({ spells });
    const { result } = renderHook(() => useSpellPreparation({ character, onCharacterChange, availableSpells: available }), {
      wrapper: ToastWrapper,
    });
    return { result, onCharacterChange };
  };

  it('prepares a spell into a slot, replacing the one that was there', () => {
    const { result, onCharacterChange } = render([missile, sleep]);
    act(() => result.current.handleSpellPreparation(1, 0, 'Light'));
    const spells = (onCharacterChange.mock.lastCall![0] as { spells: Spell[] }).spells;
    expect(spells.map((s) => s.name)).toEqual(['Sleep', 'Light']);
    expect(spells.at(-1)!.preparation).toEqual({ slotLevel: 1, slotIndex: 0 });
  });

  it('ignores a spell that is not available for that level', () => {
    const { result, onCharacterChange } = render([missile]);
    act(() => result.current.handleSpellPreparation(1, 0, 'Wish'));
    expect(onCharacterChange).not.toHaveBeenCalled();
  });

  it('finds the spell prepared in a slot, or nothing', () => {
    const { result } = render([missile, sleep]);
    expect(result.current.getPreparedSpellForSlot(1, 1)?.name).toBe('Sleep');
    expect(result.current.getPreparedSpellForSlot(1, 9)).toBeNull();
    expect(result.current.preparedSpells).toHaveLength(2);
  });
});

describe('clearSpellPreparation', () => {
  it('clears the spell in that slot only', () => {
    const { result, saved } = setup([missile, sleep]);
    act(() => result.current.clearSpellPreparation(1, 0));
    expect(saved()).toEqual(['Sleep']);
  });

  it('does nothing, and offers no Undo, for a slot with nothing prepared', () => {
    const { result, onCharacterChange } = setup([missile]);
    act(() => result.current.clearSpellPreparation(1, 5));
    expect(onCharacterChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('Undo leaves a replacement prepared in that slot since alone, so a slot never holds two spells', () => {
    const { result, saved, listen, undo, onCharacterChange } = setup([missile, sleep]);
    act(() => result.current.clearSpellPreparation(1, 0));

    const replacement = spell('Light', { slotLevel: 1, slotIndex: 0 }); // prepared into the cleared slot
    listen([sleep, replacement]);
    undo();
    const spells = (onCharacterChange.mock.lastCall![0] as { spells: Spell[] }).spells;
    expect(saved()).toEqual(['Sleep', 'Light']);
    expect(spells.filter((s) => s.preparation?.slotLevel === 1 && s.preparation?.slotIndex === 0)).toHaveLength(1);
  });

  it('Undo puts the spell back with its slot, keeping a spell prepared since', () => {
    const { result, saved, listen, undo, onCharacterChange } = setup([missile, sleep]);
    act(() => result.current.clearSpellPreparation(1, 0));

    listen([sleep, shield]);
    undo();
    expect(saved()).toEqual(['Magic Missile', 'Sleep', 'Shield']);
    const restored = (onCharacterChange.mock.lastCall![0] as { spells: Spell[] }).spells[0]!;
    expect(restored.preparation).toEqual({ slotLevel: 1, slotIndex: 0 });
  });
});
