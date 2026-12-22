import { describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useEncounterGeneration } from './useEncounterGeneration';

const toast = vi.hoisted(() => vi.fn());
vi.mock('@dice-jar/browser', () => ({ useToast: () => ({ addToast: toast }) }));
vi.mock('@dice-jar/dice', () => ({ roll: () => ({ total: 1 }), shuffle: <T>(a: T[]) => [...a] }));
// A lost network, or a release that removed the old file.
vi.mock('@/data/monsters.json', () => {
  throw new Error('Failed to fetch');
});

describe('useEncounterGeneration', () => {
  it('says so when the monster list does not load', async () => {
    const onAddToCombat = vi.fn();
    const { result } = renderHook(() =>
      useEncounterGeneration({ currentTable: ['Goblin'], tableDice: '1d12', onAddToCombat, onOpenCombatTracker: undefined }),
    );
    await act(() => result.current.generateEncounter());
    await act(() => result.current.handleAddToCombatTracker());

    expect(toast).toHaveBeenLastCalledWith("Couldn't add Goblin. Check your connection and try again.", 'error');
    expect(onAddToCombat).not.toHaveBeenCalled();
  });
});
