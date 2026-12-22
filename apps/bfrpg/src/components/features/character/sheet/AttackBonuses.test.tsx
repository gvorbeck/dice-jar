import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMockCharacter } from '@/test/helpers';
import AttackBonuses from './AttackBonuses';

vi.mock('@/hooks/dice/useDiceRoll', () => ({ useDiceRoll: () => ({ rollAttack: vi.fn() }) }));

const show = (overrides: Parameters<typeof createMockCharacter>[0]) => {
  const character = createMockCharacter(overrides);
  character.abilities.strength.modifier = 0;
  character.abilities.dexterity.modifier = 0;
  render(<AttackBonuses character={character} />);
};
const roll = (name: string) => screen.getByRole('button', { name: new RegExp(name) });

// A first level Fighter has an attack bonus of +1 (Core Rules p. 9).
describe('AttackBonuses', () => {
  it('gives a Dokkalf no penalty outside bright light (Dokkalfar p. 1)', () => {
    show({ class: 'fighter', race: 'dokkalfar', level: 1 });
    expect(roll('Melee')).toHaveTextContent('+1');
    expect(roll('Missile')).toHaveTextContent('+1');
  });
});
