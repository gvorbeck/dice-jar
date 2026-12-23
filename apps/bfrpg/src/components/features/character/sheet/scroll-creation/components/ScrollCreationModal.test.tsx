import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ScrollCreationModal } from './ScrollCreationModal';

// The game's spells stop at level 6 (Core Rules pp. 15-16).
describe('ScrollCreationModal', () => {
  it('takes no spell level above 6', async () => {
    const none = () => 1;
    render(
      <ScrollCreationModal
        isOpen
        onClose={() => {}}
        onCreateProject={() => {}}
        calculateScrollCost={none}
        calculateScrollTime={none}
        calculateSuccessRate={none}
      />,
    );
    const box = screen.getByRole('textbox', { name: 'Spell Level' });
    await userEvent.clear(box);
    await userEvent.type(box, '9');
    await userEvent.tab();
    expect(box).toHaveValue('6');
  });
});
