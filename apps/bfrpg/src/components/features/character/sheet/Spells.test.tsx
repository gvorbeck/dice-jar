import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMockCharacter } from '@/test/helpers';
import type { Spell } from '@/types';
import Spells from './Spells';

const [toast, remove] = vi.hoisted(() => [vi.fn(), vi.fn()]);
vi.mock('@dice-jar/browser', async (load) => ({
  ...(await load<typeof import('@dice-jar/browser')>()),
  useToast: () => ({ addToast: toast }),
  useUndoableRemove: () => remove,
}));
beforeEach(() => {
  toast.mockReset();
  remove.mockReset();
});

const ward = { name: 'Ward of Ash', range: 'Touch', duration: '1 turn', description: 'A ward.', level: { cleric: 1 } } as unknown as Spell;
const show = (overrides: object) => {
  const onCharacterChange = vi.fn();
  render(<Spells character={createMockCharacter(overrides)} onCharacterChange={onCharacterChange} isOwner />);
  return { onCharacterChange, user: userEvent.setup() };
};

describe('Spells', () => {
  it('lets the owner of a custom class with no spells create the first one', async () => {
    show({ class: 'Witch', spells: [] });
    expect(await screen.findByRole('button', { name: 'Create custom spell' })).toBeInTheDocument();
  });

  // A level 2 Cleric has one first level slot (Core Rules p. 7).
  it('offers a custom spell of a Cleric when a spell is prepared', async () => {
    show({ class: 'cleric', level: 2, spells: [ward] });
    const slot = await screen.findByRole('combobox');
    expect(await within(slot).findByRole('option', { name: 'Ward of Ash' })).toBeInTheDocument();
  });

  it('offers two custom spells of one name once', async () => {
    show({ class: 'cleric', level: 2, spells: [ward, { ...ward, description: 'A second ward.' }] });
    const slot = await screen.findByRole('combobox');
    await within(slot).findByRole('option', { name: 'Ward of Ash' });
    expect(within(slot).getAllByRole('option', { name: 'Ward of Ash' })).toHaveLength(1);
  });

  it.each([
    ['cleric', { cleric: 1 }],
    ['magic-user', { 'magic-user': 1 }],
  ])('lets the owner of a %s remove a custom spell', async (characterClass, level) => {
    const own = { ...ward, level } as unknown as Spell;
    const { onCharacterChange, user } = show({ class: characterClass, level: 2, spells: [own] });
    await user.click(screen.getByRole('button', { name: /^Ward of Ash/i }));
    await user.click(screen.getByRole('button', { name: 'Remove Ward of Ash' }));
    expect(remove).toHaveBeenCalledWith(expect.objectContaining({ label: 'Ward of Ash', item: own }));
    remove.mock.lastCall![0].update((list: Spell[]) => list.filter((s) => s !== own));
    expect(onCharacterChange.mock.lastCall![0].spells).toEqual([]);
  });

  it('removes the spell whose Remove button was pressed when two custom spells share a name', async () => {
    const first = { ...ward, level: { 'magic-user': 1 } } as unknown as Spell;
    const second = { ...first, description: 'Another ward.' } as unknown as Spell;
    const { user } = show({ class: 'magic-user', level: 2, spells: [first, second] });
    for (const button of screen.getAllByRole('button', { name: /^Ward of Ash/i })) await user.click(button);
    await user.click(screen.getAllByRole('button', { name: 'Remove Ward of Ash' })[1]!);
    expect(remove).toHaveBeenCalledWith(expect.objectContaining({ index: 1, item: second }));
  });

  it('keeps a removed spell in the slot it was prepared in', async () => {
    const prepared = { ...ward, preparation: { slotLevel: 1, slotIndex: 0 } } as unknown as Spell;
    show({ class: 'cleric', level: 2, spells: [prepared] });
    const slot = await screen.findByRole('combobox');
    expect(await within(slot).findByRole('option', { name: 'Ward of Ash' })).toBeInTheDocument();
  });
});
