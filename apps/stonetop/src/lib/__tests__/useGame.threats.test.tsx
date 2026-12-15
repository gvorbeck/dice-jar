import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { firestoreMockModule, firestoreStore } from '@/test/firestoreMock';
import { addToastSpy, toastModuleMock } from '@/test/toastMock';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());
vi.mock('@dice-jar/browser/toast', () => toastModuleMock());

import { useGame } from '../useGame';
import type { Threat } from '@/model';

const G = 'games/g1';
const threat = (id: string, over: Partial<Threat> = {}): Threat => ({
  id,
  name: `Threat ${id}`,
  type: 'beast',
  tracker: 'nearby',
  ...over,
});

const open = async () => {
  const view = renderHook(() => useGame('g1'));
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  return view;
};

beforeEach(() => {
  firestoreStore.reset();
  addToastSpy.mockClear();
  firestoreStore.setGame(G, { name: 'Game', createdAt: 1, characters: [], threatList: [threat('t1'), threat('t2', { crossedOff: true })] });
});

describe('the threats of a game', () => {
  it('are read in the order the GM keeps them', async () => {
    const { result } = await open();
    expect(result.current.game?.threatList?.map((t) => t.id)).toEqual(['t1', 't2']);
  });

  it('are absent for a game that has none, as the roll log is', async () => {
    firestoreStore.setGame('games/g2', { name: 'Other', createdAt: 1, characters: [] });
    const view = renderHook(() => useGame('g2'));
    await waitFor(() => expect(view.result.current.loading).toBe(false));
    expect(view.result.current.game?.threatList).toBeUndefined();
  });

  it('show another device’s new threat without a reload', async () => {
    const { result } = await open();
    act(() => firestoreStore.set(`${G}/threats/t3`, { ...threat('t3'), order: 2 }));
    await waitFor(() => expect(result.current.game?.threatList?.map((t) => t.id)).toEqual(['t1', 't2', 't3']));
  });
});

describe('saving a threat', () => {
  it('adds a threat, once even if added twice', async () => {
    const { result } = await open();
    await act(async () => {
      await result.current.addThreat(threat('t9'));
      await result.current.addThreat(threat('t9'));
    });
    expect(firestoreStore.list(`${G}/threats`).map((t) => t.id)).toEqual(['t1', 't2', 't9']);
  });

  it('changes one threat and leaves the others', async () => {
    const { result } = await open();
    await act(async () => {
      await result.current.updateThreat('t1', (t) => ({ ...t, instinct: 'to hunt' }));
    });
    expect(firestoreStore.get(`${G}/threats/t1`)).toMatchObject({ instinct: 'to hunt', order: 0 });
    expect(firestoreStore.get(`${G}/threats/t2`)).not.toHaveProperty('instinct');
  });

  // A blur saves the text of one portent and, a few milliseconds later, a click adds the next: the second must start from what the first wrote.
  it('keeps both of two edits to the same list that start together', async () => {
    const { result } = await open();
    await act(async () => {
      await Promise.all([
        result.current.updateThreat('t1', (t) => ({ ...t, portents: [{ id: 'a', text: 'Crops fail', done: false }] })),
        result.current.updateThreat('t1', (t) => ({ ...t, portents: [...(t.portents ?? []), { id: 'b', text: '', done: false }] })),
      ]);
    });
    expect(firestoreStore.get(`${G}/threats/t1`)?.['portents']).toEqual([
      { id: 'a', text: 'Crops fail', done: false },
      { id: 'b', text: '', done: false },
    ]);
  });

  it('keeps going after an edit of a removed threat failed', async () => {
    const { result } = await open();
    await act(async () => {
      await expect(result.current.updateThreat('gone', (t) => t)).rejects.toThrow('Threat not found');
      await result.current.updateThreat('t1', (t) => ({ ...t, instinct: 'to hunt' }));
    });
    expect(firestoreStore.get(`${G}/threats/t1`)).toMatchObject({ instinct: 'to hunt' });
  });

  it('removes a threat', async () => {
    const { result } = await open();
    await act(async () => {
      await result.current.removeThreat('t2');
    });
    expect(firestoreStore.has(`${G}/threats/t2`)).toBe(false);
  });

  it('says so when the threat was removed on another device', async () => {
    const { result } = await open();
    firestoreStore.delete(`${G}/threats/t1`);
    await act(async () => {
      await expect(result.current.updateThreat('t1', (t) => t)).rejects.toThrow('Threat not found');
    });
    expect(addToastSpy).toHaveBeenCalled();
  });
});
