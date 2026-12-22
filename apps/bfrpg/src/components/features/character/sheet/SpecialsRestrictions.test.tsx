import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components'; // and the UI barrel before the component: its modules import each other too
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMockCharacter } from '@/test/helpers';
import SpecialsRestrictions from './SpecialsRestrictions';

describe('SpecialsRestrictions', () => {
  const show = (characterClass: string) => render(<SpecialsRestrictions character={createMockCharacter({ class: characterClass })} />);

  // A custom class can have the name of a built-in one; only the lowercase id is the built-in class.
  it('gives a custom "Cleric" none of the Cleric abilities (Core Rules p. 7)', () => {
    const { unmount } = show('cleric');
    expect(screen.getByRole('tab', { name: 'Cleric' })).toBeInTheDocument();
    unmount();

    show('Cleric');
    expect(screen.queryByRole('tab', { name: 'Cleric' })).not.toBeInTheDocument();
  });

  it('gives a custom race "Elf" none of the Elf abilities (Core Rules p. 5)', () => {
    render(<SpecialsRestrictions character={createMockCharacter({ race: 'Elf' })} />);
    expect(screen.queryByRole('tab', { name: 'Elf' })).not.toBeInTheDocument();
  });
});
