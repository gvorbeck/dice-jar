import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { COMBINATION_CLASSES } from '@/constants';
import { createMockCharacter } from '@/test/helpers';
import { CombinationClassSelector } from './CombinationClassSelector';
import { SpellChecklistSelector } from './SpellChecklistSelector';

// A screen reader user moves by heading, so a part of a section needs a level under it.
it('nests the facts of a combination class under its name', () => {
  const character = createMockCharacter({ class: COMBINATION_CLASSES[0]!.id });
  render(<CombinationClassSelector character={character} onCombinationChange={() => {}} />);
  expect(screen.getByRole('heading', { level: 5, name: /Combination/ })).toHaveTextContent(COMBINATION_CLASSES[0]!.name);
  expect(screen.getByRole('heading', { level: 6, name: 'Base Classes Combined' })).toBeInTheDocument();
});

it('nests the spell levels of a custom class under the list title', () => {
  const spell = {
    name: 'Light',
    range: '1',
    duration: '1',
    description: 'x',
    level: { 'magic-user': 1, cleric: null, druid: null, illusionist: null, necromancer: null, paladin: null, spellcrafter: null },
  };
  render(<SpellChecklistSelector character={createMockCharacter()} availableSpells={[spell]} onSpellsChange={() => {}} />);
  expect(screen.getByRole('heading', { level: 4, name: 'Available Spells' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 5, name: /Level 1 Spells/ })).toBeInTheDocument();
});
