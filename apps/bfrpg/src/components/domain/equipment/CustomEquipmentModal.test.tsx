import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CustomEquipmentModal from './CustomEquipmentModal';

describe('Custom equipment form', () => {
  // Core Rules, p. 176: a Ring of Protection adds +1 to +3 to Armor Class while worn.
  it('saves the AC bonus of an item that is no armor', async () => {
    const user = userEvent.setup();
    const onEquipmentAdd = vi.fn();
    render(<CustomEquipmentModal isOpen onClose={vi.fn()} onEquipmentAdd={onEquipmentAdd} />);

    await user.type(screen.getByLabelText(/^Name/), 'Ring of Protection +2');
    await user.selectOptions(screen.getByRole('combobox', { name: /Category/ }), 'other');
    await user.type(screen.getByLabelText('AC Bonus (Optional)'), '2');
    await user.click(screen.getByRole('button', { name: 'Create Equipment' }));

    expect(onEquipmentAdd).toHaveBeenCalledWith(expect.objectContaining({ name: 'Ring of Protection +2', category: 'other', acBonus: 2 }));
  });
});
