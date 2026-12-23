import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components'; // and the UI barrel before the component: its modules import each other too
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CombatantWithInitiative } from '@/types';
import InitiativeTable from './InitiativeTable';

// Two monsters of one kind that rolled the same number.
const goblins = ['Goblin-0', 'Goblin-1'].map(
  (id, index) =>
    ({ id, name: 'Goblin', ac: 13, initiative: 4, isPlayer: false, _sortId: index, hp: { current: 5, max: 5 } }) as CombatantWithInitiative,
);
const show = () => {
  const props = { onUpdateInitiative: vi.fn(), onSetCurrentTurn: vi.fn(), onDeleteCombatant: vi.fn() };
  render(<InitiativeTable combatants={goblins} currentTurn={1} isCombatActive {...props} />);
  return { ...props, user: userEvent.setup() };
};

describe('InitiativeTable', () => {
  it('marks and removes the right one of two equal monsters', async () => {
    const { onDeleteCombatant, user } = show();
    const [first, second] = document.querySelectorAll('tbody tr');
    expect(first!.querySelector('[data-current]')).toBeNull();
    expect(second!.querySelector('[data-current]')).not.toBeNull();
    await user.click(screen.getAllByRole('button', { name: 'Remove Goblin from combat' })[1]!);
    expect(onDeleteCombatant).toHaveBeenCalledWith(goblins[1], 1);
  });

  it('sets the turn from a button of its own, so a field press does not', async () => {
    const { onSetCurrentTurn, user } = show();
    await user.click(screen.getAllByLabelText('Initiative for Goblin')[0]!);
    expect(onSetCurrentTurn).not.toHaveBeenCalled();
    expect(document.querySelector('tbody tr')).not.toHaveAttribute('role');
    await user.click(screen.getAllByRole('button', { name: 'Give Goblin the turn' })[0]!);
    expect(onSetCurrentTurn).toHaveBeenCalledWith(0);
  });

  it('shows HP below zero as it is', () => {
    const down = { ...goblins[0]!, hp: { current: -3, max: 5 } };
    render(
      <InitiativeTable
        combatants={[down]}
        currentTurn={0}
        isCombatActive
        onUpdateInitiative={vi.fn()}
        onSetCurrentTurn={vi.fn()}
        onDeleteCombatant={vi.fn()}
      />,
    );
    expect(screen.getByLabelText<HTMLInputElement>('Current HP for Goblin').value).toBe('-3');
  });
});
