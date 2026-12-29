import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import Start from './Start';

const gameExists = vi.hoisted(() => vi.fn<(id: string) => Promise<boolean>>());
vi.mock('@/lib/gameV2', () => ({ gameExists }));
const create = vi.fn<(name?: string) => Promise<void>>();
beforeEach(() => {
  gameExists.mockReset();
  create.mockReset().mockResolvedValue();
});

const Where = () => <output data-testid="where">{useLocation().pathname}</output>;
const show = () =>
  render(
    <MemoryRouter>
      <Start create={create} busy={false} error={null} />
      <Where />
    </MemoryRouter>,
  );
const button = (name: string) => screen.getByRole('button', { name });
const type = (name: RegExp, text: string) => userEvent.type(screen.getByRole('textbox', { name }), text);

it('makes a game without a name, or with the name in the form that a link can hold', async () => {
  show();
  await userEvent.click(button('Create Game'));
  expect(create).toHaveBeenLastCalledWith(undefined);
  await type(/^Custom game name/, 'Tuesdays at the Hearth');
  expect(screen.getByText('tuesdays-at-the-hearth-····')).toBeInTheDocument();
  await userEvent.click(button('Create Game'));
  expect(create).toHaveBeenLastCalledWith('tuesdays-at-the-hearth');
});

it('refuses a name that is too short', async () => {
  show();
  await type(/^Custom game name/, 'ab{Enter}');
  expect(screen.getByText('Use at least 3 letters or numbers.')).toBeInTheDocument();
  expect(button('Create Game')).toBeDisabled();
  expect(create).not.toHaveBeenCalled();
});

it('opens only a game that exists, with the ID as it is', async () => {
  gameExists.mockImplementation(async (id) => id === 'AbC-1');
  show();
  await type(/^Game ID/, 'AbC');
  expect(screen.getByText('Checking…')).toBeInTheDocument();
  expect(await screen.findByText('No game found with that ID.', {}, { timeout: 2500 })).toBeInTheDocument();
  expect(button('Join')).toBeDisabled();
  await type(/^Game ID/, '-1');
  expect(await screen.findByText('Game found ✓', {}, { timeout: 2500 })).toBeInTheDocument();
  expect(gameExists).toHaveBeenCalledTimes(2); // one check for each pause, not for each key
  await userEvent.click(button('Join'));
  expect(screen.getByTestId('where')).toHaveTextContent('/g/AbC-1');
});

it('says when the check fails', async () => {
  gameExists.mockRejectedValue(new Error('offline'));
  show();
  await type(/^Game ID/, 'oak');
  expect(await screen.findByText('Could not check that ID. Please try again.', {}, { timeout: 2500 })).toBeInTheDocument();
});
