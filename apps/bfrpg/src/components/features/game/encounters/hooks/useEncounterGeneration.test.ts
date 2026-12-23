import { describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useEncounterGeneration } from './useEncounterGeneration';

const toast = vi.hoisted(() => vi.fn());
vi.mock('@dice-jar/browser', async (load) => ({
  ...(await load<typeof import('@dice-jar/browser')>()),
  useToast: () => ({ addToast: toast }),
}));
vi.mock('@dice-jar/dice', () => ({ roll: () => ({ total: 1 }), shuffle: <T>(a: T[]) => [...a] }));
// A list that does not load stands for a lost network, or a release that removed the old file.
const list = vi.hoisted(() => ({ load: (): unknown => [] }));
vi.mock('@/data/monsters.json', () => ({
  get default() {
    return list.load();
  },
}));

const generate = async (onAddToCombat: () => void) => {
  const hook = renderHook(
    (add) => useEncounterGeneration({ currentTable: ['Goblin'], tableDice: '1d12', onAddToCombat: add, onOpenCombatTracker: undefined }),
    { initialProps: onAddToCombat },
  );
  await act(() => hook.result.current.generateEncounter());
  return hook;
};

describe('useEncounterGeneration', () => {
  it('says so when the monster list does not load', async () => {
    list.load = () => {
      throw new Error('Failed to fetch');
    };
    const onAddToCombat = vi.fn();
    const { result } = await generate(onAddToCombat);
    await act(() => result.current.handleAddToCombatTracker());

    expect(toast).toHaveBeenLastCalledWith("Couldn't add Goblin. Check your connection and try again.", 'error');
    expect(onAddToCombat).not.toHaveBeenCalled();
  });

  // The callback holds the game it was made with, so the one from before the wait would drop what changed since.
  it('adds once, through the newest callback, when pressed twice while the list loads', async () => {
    list.load = () => [];
    const [before, after] = [vi.fn(), vi.fn()];
    const { result, rerender } = await generate(before);
    const presses = [result.current.handleAddToCombatTracker(), result.current.handleAddToCombatTracker()];
    rerender(after); // the game changes while the list loads
    await act(() => Promise.all(presses));

    expect(before).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledTimes(1);
  });
});
