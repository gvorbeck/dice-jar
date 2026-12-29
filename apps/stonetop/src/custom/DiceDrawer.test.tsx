import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DiceDrawer } from './DiceDrawer';

it('opens with the focus in the field, rolls, and Escape gives the focus back to the tab', async () => {
  const act = vi.fn();
  render(<DiceDrawer act={act} />);
  const tab = screen.getByRole('button', { name: 'Dice' });
  expect(tab).toHaveAttribute('aria-expanded', 'false');
  await userEvent.click(tab);
  expect(tab).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByLabelText('Dice')).toHaveFocus();
  await userEvent.keyboard('2d6{Enter}');
  expect(act).toHaveBeenCalledWith(expect.objectContaining({ label: '2d6', total: expect.any(Number) }));
  await userEvent.keyboard('{Escape}');
  expect(tab).toHaveAttribute('aria-expanded', 'false');
  expect(tab).toHaveFocus();
});
