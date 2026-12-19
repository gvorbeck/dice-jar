import '@/components'; // first: the UI barrel and its parts import each other, and this order is the one that loads
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Spell } from '@/types';
import SpellDetails from './SpellDetails';

const none = { spellcrafter: null, paladin: null, cleric: null, 'magic-user': null, druid: 3, illusionist: null, necromancer: null };
const spell = (aliases?: string[]): Spell => ({
  name: 'Assume Animal Form',
  range: 'Self',
  level: none,
  duration: '1 hour/level',
  description: 'The caster changes shape.',
  ...(aliases && { aliases }),
});

// Druid Supplement p. 2: the book calls this spell Take Animal Form.
describe('SpellDetails', () => {
  it('names the book names of a spell that has aliases', () => {
    render(<SpellDetails spell={spell(['Take Animal Form'])} />);
    expect(screen.getByText('Also called Take Animal Form')).toBeTruthy();
  });

  it('shows no alias line for a spell without one', () => {
    render(<SpellDetails spell={spell()} />);
    expect(screen.queryByText(/Also called/)).toBeNull();
  });
});
