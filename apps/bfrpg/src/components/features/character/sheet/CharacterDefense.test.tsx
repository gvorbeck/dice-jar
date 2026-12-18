import '@/components'; // first: the UI barrel and its parts import each other, and this order is the one that loads
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMockAbilityScores, createMockCharacter, createMockEquipment } from '@/test/helpers';
import CharacterDefense from './CharacterDefense';

const shield = (name: string, missileAC: string) => createMockEquipment({ name, category: 'shields', AC: '+1', missileAC, wearing: true });

const average = createMockAbilityScores({ dexterity: { value: 10, modifier: 0 } });
const wearing = (equipment: ReturnType<typeof shield>[]) => createMockCharacter({ abilities: average, equipment });
const value = (label: string) => screen.getByText(label).closest('.details__row')?.querySelector('.details__content')?.textContent;

// Armor and Shields p. 1-2: a tower shield gives +1 in melee and +3 against missiles; a medium shield +1 for both.
describe('CharacterDefense', () => {
  it('shows a Missile AC when a shield gives a different bonus against missiles', () => {
    render(<CharacterDefense character={wearing([shield('Tower Shield', '+3')])} />);
    expect(value('Armor Class')).toBe('12');
    expect(value('Missile AC')).toBe('14');
  });

  it('shows no Missile AC when both bonuses are the same', () => {
    render(<CharacterDefense character={wearing([shield('Shield', '+1')])} />);
    expect(screen.queryByText('Missile AC')).toBeNull();
  });
});
