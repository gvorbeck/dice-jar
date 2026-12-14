import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMockCharacter, createMockEquipment, ToastWrapper } from '@/test/helpers';
import SavingThrows from './SavingThrows';

const helpText = async (equipment: ReturnType<typeof createMockEquipment>[]) => {
  const user = userEvent.setup();
  render(<SavingThrows character={createMockCharacter({ class: 'fighter', race: 'human', level: 1, equipment })} />, {
    wrapper: ToastWrapper,
  });
  await user.tab();
  expect(screen.getByRole('button', { name: 'Saving throw rules' })).toHaveFocus();
  return (await screen.findByRole('tooltip')).textContent;
};

// Core Rules, p. 176: the Protection bonus of a worn item applies to saving throw rolls, so the targets on the sheet are lower.
describe('Saving throw help', () => {
  it('tells that worn equipment changes the targets', async () => {
    const ring = createMockEquipment({ name: 'Ring of Protection +2', category: 'other', acBonus: 2, wearing: true });
    expect(await helpText([ring])).toContain('Worn equipment: +2 to saves');
  });

  it('says nothing about equipment when none changes the targets', async () => {
    const ring = createMockEquipment({ name: 'Ring of Protection +2', category: 'other', acBonus: 2, wearing: false });
    expect(await helpText([ring])).not.toContain('Worn equipment');
  });
});
