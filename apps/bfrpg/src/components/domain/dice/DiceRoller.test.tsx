import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@dice-jar/browser';
import { expect, it } from 'vitest';
import DiceRoller from './DiceRoller';

it('opens the dice window, and gives focus back to its button on close', async () => {
  const user = userEvent.setup();
  render(
    <ToastProvider Entry={() => null}>
      <DiceRoller />
    </ToastProvider>,
  );
  const button = screen.getByRole('button', { name: 'Open dice roller' });
  await user.click(button);
  expect(await screen.findByRole('textbox', { name: 'Enter dice notation' })).toBeInTheDocument();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(button).toHaveFocus();
});
