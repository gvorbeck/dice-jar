import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createMockCharacter } from '@/test/helpers';
import EquipmentSelector from './EquipmentSelector';

// Core Rules p. 10: 10 sp make 1 gp. Three tenths of a gold piece must buy a 3 sp item, with no rounding in the way.
it('sells an item to a purse that holds exactly its price', async () => {
  const user = userEvent.setup();
  const character = createMockCharacter({ currency: { gold: 0, silver: 3 } });
  render(<EquipmentSelector character={character} mode="buy" onEquipmentAdd={vi.fn()} headingLevel="h3" />);
  await user.type(await screen.findByLabelText('Filter accordion items'), 'Sealing Wax');
  await user.click(document.querySelector('.accordion__head')!);
  const item = (await screen.findByText(/^Sealing Wax/)).closest<HTMLElement>('.shop__item')!;
  expect(within(item).getByRole('button')).toBeEnabled();
});
