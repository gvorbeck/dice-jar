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

  // Escape closes with no blur, and the box keeps a typed number as it goes away.
  it('opens empty again after a number was typed and Escape pressed', async () => {
    const user = userEvent.setup();
    const form = (isOpen: boolean) => <CustomEquipmentModal isOpen={isOpen} onClose={vi.fn()} onEquipmentAdd={vi.fn()} />;
    const { rerender } = render(form(true));
    await user.type(screen.getByLabelText('Cost Value'), '50');
    await user.keyboard('{Escape}');
    rerender(form(false));
    rerender(form(true));
    expect(screen.getByLabelText<HTMLInputElement>('Cost Value').value).toBe('0');
  });

  const open = async (category: string) => {
    const user = userEvent.setup();
    const onEquipmentAdd = vi.fn();
    const onClose = vi.fn();
    render(<CustomEquipmentModal isOpen onClose={onClose} onEquipmentAdd={onEquipmentAdd} />);
    await user.type(screen.getByLabelText(/^Name/), 'Test item');
    await user.selectOptions(screen.getByRole('combobox', { name: /Category/ }), category);
    return { user, onEquipmentAdd, onClose };
  };

  it('saves the properties of a weapon', async () => {
    const { user, onEquipmentAdd } = await open('weapon');
    await user.selectOptions(screen.getByRole('combobox', { name: /Weapon Type/ }), 'missile');
    await user.selectOptions(screen.getByRole('combobox', { name: /Size/ }), 'M');
    await user.type(screen.getByLabelText(/^Damage/), '1d6');
    await user.type(screen.getByLabelText(/Two-Handed Damage/), '1d8');
    await user.clear(screen.getByLabelText('Short range'));
    await user.type(screen.getByLabelText('Short range'), '10');
    await user.clear(screen.getByLabelText('Medium range'));
    await user.type(screen.getByLabelText('Medium range'), '20');
    await user.clear(screen.getByLabelText('Long range'));
    await user.type(screen.getByLabelText('Long range'), '30');
    await user.type(screen.getByLabelText(/Ammunition Types/), 'arrows, bolts');
    await user.click(screen.getByRole('button', { name: 'Create Equipment' }));

    expect(onEquipmentAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        damage: '1d6',
        twoHandedDamage: '1d8',
        type: 'missile',
        size: 'M',
        range: [10, 20, 30],
        ammo: ['arrows', 'bolts'],
      }),
    );
  });

  it('saves the AC of armor as a number', async () => {
    const { user, onEquipmentAdd } = await open('armor');
    await user.type(screen.getByLabelText(/Armor Class \(AC\)/), '14');
    await user.type(screen.getByLabelText(/Missile AC/), '13');
    await user.click(screen.getByRole('button', { name: 'Create Equipment' }));

    expect(onEquipmentAdd).toHaveBeenCalledWith(expect.objectContaining({ AC: 14, missileAC: '13' }));
  });

  it('saves the capacity of an animal', async () => {
    const { user, onEquipmentAdd } = await open('beasts-of-burden');
    await user.clear(screen.getByLabelText(/Animal Weight/));
    await user.type(screen.getByLabelText(/Animal Weight/), '500');
    await user.clear(screen.getByLabelText(/Low Capacity/));
    await user.type(screen.getByLabelText(/Low Capacity/), '200');
    await user.clear(screen.getByLabelText(/Max Capacity/));
    await user.type(screen.getByLabelText(/Max Capacity/), '400');
    await user.click(screen.getByRole('button', { name: 'Create Equipment' }));

    expect(onEquipmentAdd).toHaveBeenCalledWith(expect.objectContaining({ animalWeight: 500, lowCapacity: 200, capacity: 400 }));
  });

  it('closes on Cancel and saves nothing', async () => {
    const { user, onEquipmentAdd, onClose } = await open('other');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalled();
    expect(onEquipmentAdd).not.toHaveBeenCalled();
  });
});
