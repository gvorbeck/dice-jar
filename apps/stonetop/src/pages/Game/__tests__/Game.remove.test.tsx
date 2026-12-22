import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute } from '@/test/renderWithProviders';
import { Game } from '../Game';
import type { GameSession } from '@/model';

const removeCharacter = vi.hoisted(() => vi.fn<(id: string) => Promise<void>>());

const session: GameSession = {
  id: 'g1',
  name: 'Party',
  createdAt: 0,
  characters: [
    { id: 'a', name: 'Brgenwose', playbook: 'heavy', level: 1 },
    { id: 'b', name: 'Mara', playbook: 'fox', level: 1 },
  ],
};

vi.mock('@/lib/useGame', () => ({
  useGame: () => ({
    game: session,
    loading: false,
    error: null,
    removeCharacter,
    reorderCharacters: vi.fn(),
    updateGameName: vi.fn(),
    addCharacter: vi.fn(),
    replaceGameData: vi.fn(),
    logRoll: vi.fn(),
  }),
}));

const ask = async () => {
  renderRoute(<Game />, '/game/g1', '/game/:id');
  await userEvent.click(screen.getByRole('button', { name: /^Remove Brgenwose/ }));
  return screen.findByRole('alertdialog');
};

beforeEach(() => {
  removeCharacter.mockReset();
});

describe('Game remove character', () => {
  it('names the character being removed so the GM confirms the right one', async () => {
    const dialog = await ask();
    expect(dialog).toHaveTextContent('Brgenwose');
    expect(dialog).toHaveTextContent(/permanently removed/i);
    expect(removeCharacter).not.toHaveBeenCalled();
  });

  it('keeps the character when the GM cancels', async () => {
    await ask();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(removeCharacter).not.toHaveBeenCalled();
  });

  it('removes the character once, locks both buttons while it saves, then closes', async () => {
    let finish: () => void = () => {};
    removeCharacter.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    await ask();
    await userEvent.click(screen.getByRole('button', { name: 'Remove character' }));

    expect(removeCharacter).toHaveBeenCalledExactlyOnceWith('a');
    expect(screen.getByRole('button', { name: 'Removing…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();

    await act(async () => finish());
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('stays open and shows an error when the delete fails', async () => {
    removeCharacter.mockRejectedValue(new Error('offline'));
    await ask();
    await userEvent.click(screen.getByRole('button', { name: 'Remove character' }));

    expect(await screen.findByText('Failed to remove character. Please try again.')).toBeInTheDocument();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove character' })).toBeEnabled();
  });
});
