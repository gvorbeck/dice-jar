import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import GameName from './GameName';

const stored = vi.hoisted(() => ({ doc: {} as { name?: string } }));
const renameGame = vi.hoisted(() => vi.fn<(game: string, name: string, onFail: (e: unknown) => void) => void>());
const nameMissingGame = vi.hoisted(() => vi.fn<(game: string) => void>());
vi.mock('@/lib/gameV2', () => ({ renameGame, nameMissingGame }));
vi.mock('@dice-jar/app', async (actual) => ({ ...(await actual<object>()), useGameDoc: () => stored.doc }));

const show = (doc: { name?: string }) => {
  stored.doc = doc;
  render(
    <MemoryRouter initialEntries={['/g/long-winter']}>
      <Routes>
        <Route path="/g/:gameId" element={<GameName premium={false} mark={<i>premium</i>} />} />
      </Routes>
      <button>Elsewhere</button>
    </MemoryRouter>,
  );
};
const pencil = () => screen.getByRole('button', { name: 'Edit game name' });
const input = () => screen.getByRole('textbox', { name: 'Name of the game' });
beforeEach(() => void vi.clearAllMocks());

it('turns the title into an input, and Enter saves the new name and goes back to the pencil', async () => {
  show({ name: 'The Long Winter' });
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('The Long Winterpremium');
  await userEvent.click(pencil());
  expect(input()).toHaveValue('The Long Winter');
  expect(input()).toHaveFocus();
  await userEvent.keyboard(' The Thaw {Enter}'); // the old name is selected, so typing replaces it
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(pencil()).toHaveFocus();
  await vi.waitFor(() => expect(renameGame).toHaveBeenCalledExactlyOnceWith('long-winter', 'The Thaw', expect.any(Function)));
});

it('saves when the player goes elsewhere, and leaves the focus there', async () => {
  show({ name: 'The Long Winter' });
  await userEvent.click(pencil());
  await userEvent.keyboard('The Thaw');
  await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));
  await vi.waitFor(() => expect(renameGame).toHaveBeenCalledExactlyOnceWith('long-winter', 'The Thaw', expect.any(Function)));
  expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus();
});

it('saves nothing after Escape, for an empty name or for the same name', async () => {
  show({ name: 'The Long Winter' });
  for (const keys of ['The Thaw{Escape}', '{Backspace}{Enter}', '{Enter}']) {
    await userEvent.click(pencil());
    await userEvent.keyboard(keys);
    expect(screen.queryByRole('textbox')).toBeNull();
  }
  await new Promise((done) => setTimeout(done, 20));
  expect(renameGame).not.toHaveBeenCalled();
});

it('says so when the save fails', async () => {
  renameGame.mockImplementation((_game, _name, onFail) => onFail(new Error('no')));
  show({ name: '' });
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Stonetop Game');
  expect(nameMissingGame).not.toHaveBeenCalled();
  await userEvent.click(pencil());
  await userEvent.keyboard('The Thaw{Enter}');
  expect(await screen.findByRole('alert')).toHaveTextContent('The name was not saved. Try again.');
});

it('gives a name to a game that has none, because the rules refuse its other saves', async () => {
  show({});
  await vi.waitFor(() => expect(nameMissingGame).toHaveBeenCalledExactlyOnceWith('long-winter'));
});

const State = () => <output>{JSON.stringify(useLocation().state)}</output>;

it('shows the ID of a new game once, with a copy button', async () => {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/g/long-winter', state: { isNew: true } }]}>
      <Routes>
        <Route path="/g/:gameId" element={<GameName premium={false} mark={null} />} />
      </Routes>
      <State />
    </MemoryRouter>,
  );
  const ask = await screen.findByRole('dialog', { name: 'Your Game ID' });
  expect(ask).toHaveTextContent('long-winter');
  const user = userEvent.setup(); // it has a clipboard
  await user.click(screen.getByRole('button', { name: 'Copy game ID' }));
  expect(await navigator.clipboard.readText()).toBe('long-winter');
  expect(await screen.findByRole('button', { name: 'Copied!' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Got it' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent('null'); // Back to the page of the game does not ask again
});
