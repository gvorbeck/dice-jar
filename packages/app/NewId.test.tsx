// @vitest-environment jsdom
import { MemoryRouter, useLocation } from 'react-router-dom';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { NewId } from './NewId';

afterEach(cleanup);

const State = () => <output data-testid="state">{JSON.stringify(useLocation().state)}</output>;
const show = (state: object | null) =>
  render(
    <MemoryRouter initialEntries={[{ pathname: '/g/long-winter', state }]}>
      <NewId gameId="long-winter" word="Crew" />
      <State />
    </MemoryRouter>,
  );

it('shows the ID of a new game once, with a copy button', async () => {
  show({ isNew: true });
  const ask = await screen.findByRole('dialog', { name: 'Your Crew ID' });
  expect(ask.textContent).toContain('long-winter');
  expect(ask.textContent).toContain("It's the only way to access this crew.");
  const user = userEvent.setup(); // it has a clipboard
  await user.click(screen.getByRole('button', { name: 'Copy crew ID' }));
  expect(await navigator.clipboard.readText()).toBe('long-winter');
  expect(await screen.findByRole('button', { name: 'Copied!' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Got it' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByTestId('state').textContent).toBe('null'); // Back to the page of the game does not ask again
});

it('says so when the browser cannot copy', async () => {
  show({ isNew: true });
  const user = userEvent.setup();
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('no'));
  await user.click(await screen.findByRole('button', { name: 'Copy crew ID' }));
  expect(await screen.findByText('Could not copy. Copy the ID by hand.')).toBeTruthy();
});

it('shows nothing for a game that is not new', () => {
  show(null);
  expect(screen.queryByRole('dialog')).toBeNull();
});
