import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import CantripModal from './CantripModal';

describe('CantripModal', () => {
  it('is one dialog, named by its title', () => {
    render(
      <CantripModal
        isOpen
        onClose={() => {}}
        onAdd={() => {}}
        availableCantrips={[]}
        selectedCantripName=""
        onSelectionChange={() => {}}
        spellTypeInfo={{
          type: 'cantrips',
          singular: 'cantrip',
          capitalized: 'Cantrips',
          capitalizedSingular: 'Cantrip',
          abilityScore: 'Intelligence',
        }}
        mode="edit"
        cantripOptions={[]}
      />,
    );
    const dialogs = screen.getAllByRole('dialog');
    expect(dialogs).toHaveLength(1);
    expect(dialogs[0]).toHaveAccessibleName('Add Cantrips');
  });
});
