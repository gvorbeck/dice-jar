import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMockCharacter } from '@/test/helpers';
import type { Spell } from '@/types';
import Spells from './Spells';

const toast = vi.hoisted(() => vi.fn());
vi.mock('@dice-jar/browser', async (load) => ({
  ...(await load<typeof import('@dice-jar/browser')>()),
  useToast: () => ({ addToast: toast }),
  useUndoableRemove: () => vi.fn(),
}));
beforeEach(() => toast.mockReset());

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
});
