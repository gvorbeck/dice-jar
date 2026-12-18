import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { CombatantWithInitiative } from '@/types';
import CombatantCard from './CombatantCard';

const combatant = (overrides: Partial<CombatantWithInitiative>): CombatantWithInitiative => ({
  id: 'a-0',
  name: 'Brom',
  ac: 12,
  initiative: 0,
  isPlayer: true,
  _sortId: 0,
  dexModifier: 0,
  hp: { current: 8, max: 8 },
  ...overrides,
});

// Armor and Shields p. 1-2: a tower shield gives +1 AC in melee and +3 against missiles.
describe('CombatantCard', () => {
  it('shows the missile AC when it differs from the AC', () => {
    render(<CombatantCard combatant={combatant({ missileAc: 14 })} index={0} variant="combat" />);
    expect(screen.getByText('AC 12 (missile 14)')).toBeTruthy();
    expect(screen.getByRole('listitem', { name: 'Brom, Player, AC 12, missile 14' })).toBeTruthy();
  });

  it('shows one AC for a combatant with no different missile AC', () => {
    render(<CombatantCard combatant={combatant({ missileAc: 12 })} index={0} variant="combat" />);
    expect(screen.getByText('AC 12')).toBeTruthy();
  });
});
