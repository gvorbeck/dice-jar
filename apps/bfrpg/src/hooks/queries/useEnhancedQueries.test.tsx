import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const { watchCharacter, watchGame } = vi.hoisted(() => ({ watchCharacter: vi.fn(() => () => {}), watchGame: vi.fn(() => () => {}) }));
vi.mock('@/services', () => ({ watchCharacter, watchGame, watchUserCharacters: vi.fn(), watchUserGames: vi.fn() }));
const { auth } = vi.hoisted(() => ({ auth: { user: { uid: 'u' } as { uid: string } | null } }));
vi.mock('@/hooks', () => ({ useAuth: () => auth }));
vi.mock('@dice-jar/browser', async (orig) => ({ ...(await orig<object>()), useToast: () => ({ addToast: vi.fn() }) }));

import { useEnhancedCharacterSheet, useEnhancedGame } from './useEnhancedQueries';

describe('useEnhanced* with a half-empty key', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    ['u', ''],
    ['', 'c'],
    ['', ''],
  ])('does not subscribe to a character for (%j, %j)', (userId, id) => {
    renderHook(() => useEnhancedCharacterSheet(userId, id));
    expect(watchCharacter).not.toHaveBeenCalled();
  });

  // The database refuses a signed-out read of a game, and that answer must not outlive the sign-in.
  it('subscribes to a game again after a sign-in', () => {
    auth.user = null;
    const { rerender } = renderHook(() => useEnhancedGame('u', 'g'));
    auth.user = { uid: 'u' };
    rerender();
    expect(watchGame).toHaveBeenCalledTimes(2);
  });

  it('does not subscribe to a game with a missing id', () => {
    renderHook(() => useEnhancedGame('u', ''));
    expect(watchGame).not.toHaveBeenCalled();
  });

  it('subscribes once both ids are there', () => {
    renderHook(() => useEnhancedCharacterSheet('u', 'c'));
    expect(watchCharacter).toHaveBeenCalledWith('u', 'c', expect.any(Function), expect.any(Function));
  });
});
