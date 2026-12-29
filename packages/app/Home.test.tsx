// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { isOpenableId } from '@dice-jar/game-id';
import type { ComponentType } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { GameContext } from './context';
import Home from './Home';
import { defineGame, type HomeProps } from './index';

const createGame = vi.hoisted(() => vi.fn<(game: unknown, id: string) => Promise<void>>());
vi.mock('./store', () => ({ createGame }));
afterEach(() => {
  cleanup();
  localStorage.clear();
  createGame.mockReset();
});

const Where = () => {
  const { pathname, state } = useLocation();
  return (
    <output data-testid="where" data-state={JSON.stringify(state)}>
      {pathname}
    </output>
  );
};
const show = (words?: { game: string; newGame: string }, Own?: ComponentType<HomeProps>) =>
  render(
    <MemoryRouter>
      <GameContext
        value={{
          home: 'Tiny',
          game: defineGame({
            app: 'tiny',
            site: { name: 'Tiny', sep: ' · ' },
            recentKey: 'tn.games',
            idWords: () => Promise.resolve(['Field Medicine', 'Zero-G']),
            ...(words && { words }),
            records: [],
            legal: () => null,
          }),
        }}
      >
        <Home Hero={() => <p>Art</p>} Own={Own} />
        <Where />
      </GameContext>
    </MemoryRouter>,
  );
const where = () => screen.getByTestId('where').textContent;

it('shows the name, the art, then the way to make a game and the way to open one', () => {
  show();
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Tiny');
  expect(screen.getByText('Art').parentElement?.className).toBe('hero');
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['New game', 'Open a game']);
  expect(screen.queryByRole('heading', { name: 'Recent' })).toBeNull();
});

it('uses the word of the game', () => {
  show({ game: 'Crew', newGame: 'Create crew' });
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['New crew', 'Open a crew']);
  expect(screen.getByRole('button', { name: 'Create crew' })).toBeTruthy();
  expect(screen.getByRole('textbox', { name: 'Crew ID' })).toBeTruthy();
});

it('makes a game with an ID that a link can hold, and opens it', async () => {
  createGame.mockResolvedValue();
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Generate game' }));
  await waitFor(() => expect(where()).toMatch(/^\/g\//));
  const id = createGame.mock.calls[0]![1];
  expect(id).toMatch(/^(field-medicine|zero-g)-(field-medicine|zero-g)-[a-z0-9]{6}$/);
  expect(isOpenableId(id)).toBe(true);
  expect(where()).toBe(`/g/${id}`);
  expect(screen.getByTestId('where').dataset['state']).toBe('{"isNew":true}');
});

it('lets a game draw its own two sections, and gives a typed name a random ending', async () => {
  createGame.mockResolvedValue();
  show(undefined, ({ create }) => <button onClick={() => create('My Table')}>Begin</button>);
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Begin' }));
  await waitFor(() => expect(where()).toMatch(/^\/g\/my-table-[a-z0-9]+$/));
});

it('stays and says so when the game cannot be made', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  createGame.mockRejectedValue(new Error('offline'));
  show();
  await userEvent.click(screen.getByRole('button', { name: 'Generate game' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Could not create a game. Check your connection and try again.');
  expect(where()).toBe('/');
});

it('opens a typed ID in the form that a link can hold', async () => {
  show();
  const open = screen.getByRole('button', { name: 'Open' });
  expect(open.hasAttribute('disabled')).toBe(true);
  await userEvent.type(screen.getByRole('textbox', { name: 'Game ID' }), 'My Game!');
  expect(screen.getByText(/^Opens my-game\./)).toBeTruthy();
  await userEvent.click(open);
  expect(where()).toBe('/g/my-game');
});

it.each(['AbC123xYzAbC123xYz01', 'AbCqweRTxYzAbCqwexYz'])(
  'opens the ID %s of Firestore as it is, because an old game can have one',
  async (id) => {
    show();
    await userEvent.type(screen.getByRole('textbox', { name: 'Game ID' }), `${id}{Enter}`);
    expect(where()).toBe(`/g/${id}`);
  },
);

it('does not take a typed name of the same length for one', async () => {
  show();
  await userEvent.type(screen.getByRole('textbox', { name: 'Game ID' }), 'ThursdayNightDungeon{Enter}');
  expect(where()).toBe('/g/thursdaynightdungeon');
});

it('Enter on an ID that is too short does nothing', async () => {
  show();
  await userEvent.type(screen.getByRole('textbox', { name: 'Game ID' }), 'ab{Enter}');
  expect(where()).toBe('/');
});

it('lists the games that this browser opened', () => {
  localStorage.setItem('tn.games', '["oak-1","elm-2"]');
  show();
  const list = within(screen.getByRole('list'));
  expect(list.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/g/oak-1', '/g/elm-2']);
});
