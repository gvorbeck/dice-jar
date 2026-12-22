import { describe, it, expect, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import userEvent from '@testing-library/user-event';
import { renderRoute } from '@/test/renderWithProviders';
import { Game } from '../Game';
import type { GameSession } from '@/model';

// The restore token as the game document holds it; a change re-renders the page as a snapshot would.
const token = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  let value = 'first';
  return {
    get: () => value,
    set: (next: string) => ((value = next), listeners.forEach((l) => l())),
    subscribe: (l: () => void) => (listeners.add(l), () => void listeners.delete(l)),
  };
});
const session: GameSession = { id: 'g1', name: 'Party', createdAt: 0, characters: [{ id: 'a', name: 'Mara', playbook: 'fox', level: 1 }] };

vi.mock('@/lib/useGame', () => ({
  useGame: () => ({
    game: session,
    loading: false,
    locked: false,
    error: null,
    restoreToken: useSyncExternalStore(token.subscribe, token.get),
    removeCharacter: vi.fn(),
    reorderCharacters: vi.fn(),
    updateGameName: vi.fn(),
    addCharacter: vi.fn(),
    replaceGameData: vi.fn(),
    logRoll: vi.fn(),
  }),
}));

describe('Game page during a restore', () => {
  // A restore changes the token in its first batch and goes on writing: an open dialog, like the import one, must stay.
  it('keeps an open dialog when the restore token changes', async () => {
    renderRoute(<Game />, '/game/g1', '/game/:id');
    await userEvent.click(screen.getByRole('button', { name: /^Remove Mara/ }));
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    act(() => token.set('second'));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});
