import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Party from './Party';

const reorderCharacters = vi.hoisted(() => vi.fn<(game: string, ids: string[], onFail: (e: unknown) => void) => Promise<void>>());
vi.mock('@/lib/gameV2', () => ({ reorderCharacters }));

const show = (...titles: string[]) =>
  render(
    <MemoryRouter initialEntries={['/g/long-winter']}>
      <Routes>
        <Route path="/g/:gameId" element={<Party cards={titles.map((title) => ({ id: title, title, warn: undefined, card: title }))} />} />
      </Routes>
    </MemoryRouter>,
  );

it('moves a character with the buttons of its row, says so, and says when the save fails', async () => {
  reorderCharacters.mockImplementation(async (_game, _ids, onFail) => onFail(new Error('no')));
  show('Fox', 'Judge', 'Ranger');
  expect(screen.getByRole('button', { name: 'Move Fox up' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Move Ranger down' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Move Fox down' }));
  expect(screen.getByText('Fox moved to position 2 of 3.')).toBeInTheDocument();
  expect(reorderCharacters).toHaveBeenCalledWith('long-winter', ['Judge', 'Fox', 'Ranger'], expect.any(Function));
  expect(await screen.findByRole('alert')).toHaveTextContent('The new order was not saved. Try again.');
});

it('counts two quick presses as two steps, before the new order is on the page', async () => {
  reorderCharacters.mockReset().mockResolvedValue(undefined);
  show('Fox', 'Judge', 'Ranger');
  const down = screen.getByRole('button', { name: 'Move Fox down' });
  await userEvent.click(down);
  await userEvent.click(down);
  expect(screen.getByText('Fox moved to position 3 of 3.')).toBeInTheDocument();
  await vi.waitFor(() =>
    expect(reorderCharacters).toHaveBeenLastCalledWith('long-winter', ['Judge', 'Ranger', 'Fox'], expect.any(Function)),
  );
});

it('has no way to move a character that is alone', () => {
  show('Fox');
  expect(screen.getByRole('row', { name: 'Fox' })).toBeInTheDocument();
  expect(screen.queryByRole('button')).toBeNull();
});
