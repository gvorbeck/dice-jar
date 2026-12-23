import '@/utils'; // first: validation/rules and utils import each other, and this order is the one that loads
import '@/components';
import { render, screen, waitFor } from '@testing-library/react';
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
  expect(await screen.findByRole('textbox', { name: 'Dice Notation' })).toBeInTheDocument();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await waitFor(() => expect(button).toHaveFocus()); // React Aria returns focus on the next frame
});
