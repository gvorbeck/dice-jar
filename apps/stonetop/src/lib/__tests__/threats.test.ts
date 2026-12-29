import { beforeEach, describe, expect, it, vi } from 'vitest';
import { firestoreMockModule, firestoreStore } from '@/test/firestoreMock';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());

import { runTransaction } from 'firebase/firestore';
import { readMovedGame, replaceGame } from '../gameV2';
import type { Threat } from '@/model';

const base = { name: 'Nia', type: 'wildcard', tracker: 'homefront' } as const;
const threat = (id: string, over: Partial<Threat> = {}): Threat => ({ id, ...base, ...over });
const path = (id: string) => `games/g1/threats/${id}`;
beforeEach(() => {
  firestoreStore.reset();
  firestoreStore.set('games/g1', { name: 'Game', createdAt: 1, characters: [], schemaVersion: 2 });
});

describe('a game with threats, as a backup holds it', () => {
  beforeEach(() => {
    firestoreStore.set(path('t-b'), { id: 't-b', ...base, order: 1 });
    firestoreStore.set(path('t-a'), { id: 't-a', ...base, order: 0, crossedOff: true });
  });

  it('is read with its threats in the GM order, under threatList', async () => {
    const game = await readMovedGame('g1');
    expect((game['threatList'] as { id: string }[]).map((t) => t.id)).toEqual(['t-a', 't-b']);
    expect(game).not.toHaveProperty('threats');
  });

  it('is restored with the threats of the backup and none of the old ones', async () => {
    const backup = { name: 'Back', createdAt: 1, characters: [], threatList: [threat('new-1'), threat('new-2', { crossedOff: true })] };
    await replaceGame('g1', backup);
    expect(firestoreStore.list('games/g1/threats').map((t) => t.id)).toEqual(['new-1', 'new-2']);
    expect(firestoreStore.get(path('new-2'))).toMatchObject({ order: 1, crossedOff: true });
  });

  it('removes every threat when the backup has none', async () => {
    await replaceGame('g1', { name: 'Back', createdAt: 1, characters: [] });
    expect(firestoreStore.list('games/g1/threats')).toEqual([]);
  });

  it('refuses a backup that is too large to restore in one step, threats counted', async () => {
    const threatList = Array.from({ length: 451 }, (_, i) => threat(`t${i}`));
    await expect(replaceGame('g1', { name: 'Back', createdAt: 1, characters: [], threatList })).rejects.toThrow('too large');
  });

  // The log keeps every roll, so a long game's own backup holds more rolls than one batch takes (Firestore caps a batch at 500 writes).
  it('restores a backup with more rolls than one batch takes, each batch under the cap', async () => {
    const roll = (i: number) => ({
      id: `r${i}`,
      characterId: 'c1',
      characterName: 'Ada',
      moveName: 'Fight',
      stat: 'STR',
      dice: [3, 4],
      mod: 1,
      total: 8,
      mode: 'normal',
      createdAt: 1000 + i,
    });
    const diceRolls = Array.from({ length: 1000 }, (_, i) => roll(i));
    const writes: number[] = [];
    const real = vi.mocked(runTransaction).getMockImplementation()!;
    vi.mocked(runTransaction).mockImplementation(
      (db, updater) =>
        real(db, async (tx) => {
          let n = 0;
          const counted = {
            ...tx,
            set: (...a: Parameters<typeof tx.set>) => (n++, tx.set(...a)),
            delete: (r: Parameters<typeof tx.delete>[0]) => (n++, tx.delete(r)),
          };
          await updater(counted as typeof tx);
          writes.push(n);
        }) as never,
    );
    try {
      await replaceGame('g1', { name: 'Back', createdAt: 1, characters: [], diceRolls });
    } finally {
      vi.mocked(runTransaction).mockImplementation(real);
    }
    expect(firestoreStore.list('games/g1/rolls')).toHaveLength(1000);
    expect(Math.max(...writes)).toBeLessThanOrEqual(450);
  });
});
