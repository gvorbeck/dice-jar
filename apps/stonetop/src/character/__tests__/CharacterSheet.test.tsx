import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderRoute } from '@/test/renderWithProviders';
import { CharacterPlaybook } from '@/pages/CharacterPlaybook/CharacterPlaybook';
import type { GameSession } from '@/model';

const mockGame: GameSession = {
  id: 'game-1',
  name: 'The Long Road',
  createdAt: 0,
  characters: [{ id: 'char-1', name: 'Sable', playbook: 'blessed', level: 1 }],
};

vi.mock('@/lib/useGame', () => ({
  useGame: () => ({
    game: mockGame,
    loading: false,
    error: null,
    updateCharacterName: vi.fn(),
    updateCharacterData: vi.fn(),
    adjustCharacterStats: vi.fn(),
    updateGameName: vi.fn(),
    updateContent: vi.fn(),
    updateIWonder: vi.fn(),
    updateSteading: vi.fn(),
    addCharacter: vi.fn(),
    removeCharacter: vi.fn(),
  }),
}));

describe('CharacterSheet — playbook-specific sections', () => {
  it('renders Blessed-specific "Sacred Pouch" section for a blessed character', async () => {
    renderRoute(<CharacterPlaybook />, '/g/game-1/c/char-1', '/g/:gameId/c/:characterId');
    // The first render of the whole page, with its lazy sections, takes about 6 s on a slow machine with coverage on.
    expect(await screen.findByText('Sacred Pouch', undefined, { timeout: 15_000 })).toBeInTheDocument();
  }, 15_000);
});
