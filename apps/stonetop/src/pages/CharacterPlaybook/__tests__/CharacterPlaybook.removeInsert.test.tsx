import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderRoute } from '@/test/renderWithProviders';
import { CharacterPlaybook } from '../CharacterPlaybook';
import type { GameSession } from '@/model';

const updateCharacterData = vi.hoisted(() => vi.fn<(id: string, data: unknown) => Promise<void>>());

const mockGame: GameSession = {
  id: 'game-1',
  name: 'The Long Road',
  createdAt: 0,
  characters: [{ id: 'char-1', name: 'Aldric', playbook: 'heavy', level: 1, data: { inserts: ['Ghost'] } }],
};

vi.mock('@/lib/useGame', () => ({
  useGame: () => ({
    game: mockGame,
    loading: false,
    error: null,
    updateCharacterName: vi.fn(),
    updateCharacterData,
    adjustCharacterStats: vi.fn(),
    updateGameName: vi.fn(),
    updateContent: vi.fn(),
    updateIWonder: vi.fn(),
    updateSteading: vi.fn(),
    addCharacter: vi.fn(),
    removeCharacter: vi.fn(),
    logRoll: vi.fn(),
  }),
}));

// The page also saves the sheet's starting values when it opens, so look only at saves that change the inserts.
const insertSaves = () =>
  updateCharacterData.mock.calls.filter(([, data]) => typeof data === 'object' && data !== null && 'inserts' in data);

const ask = async () => {
  renderRoute(<CharacterPlaybook />, '/g/game-1/c/char-1', '/g/:gameId/c/:characterId');
  await userEvent.click(screen.getByRole('tab', { name: 'Ghost' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Remove Ghost' }));
  return screen.findByRole('alertdialog');
};

beforeEach(() => {
  updateCharacterData.mockReset();
  updateCharacterData.mockResolvedValue(undefined);
});

// Full-page renders: well under the 5s default locally, but CI runners are several times slower.
describe('CharacterPlaybook remove insert', () => {
  it('names the tab before removing it', async () => {
    const dialog = await ask();
    expect(dialog).toHaveTextContent('Remove Ghost?');
    expect(dialog).toHaveTextContent('This will remove the Ghost tab from this character sheet.');
    expect(insertSaves()).toEqual([]);
  }, 20000);

  it('keeps the tab when the player cancels', async () => {
    await ask();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(insertSaves()).toEqual([]);
  }, 20000);

  it('saves the shorter list of inserts and closes', async () => {
    await ask();
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(insertSaves().map(([id, data]) => [id, data])).toEqual([['char-1', { inserts: [] }]]);
    await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  }, 20000);

  it('stays open and shows an error when the save fails', async () => {
    updateCharacterData.mockRejectedValue(new Error('offline'));
    await ask();
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(await screen.findByText('Failed to remove insert. Try again.')).toBeInTheDocument();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove' })).toBeEnabled();
  }, 20000);
});
