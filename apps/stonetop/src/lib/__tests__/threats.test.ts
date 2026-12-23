import { beforeEach, describe, expect, it, vi } from 'vitest';
import { firestoreMockModule, firestoreStore } from '@/test/firestoreMock';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());

import { FieldPath, runTransaction, updateDoc } from 'firebase/firestore';
import { addThreat, editThreat, readMovedGame, removeThreat, replaceGame } from '../gameV2';
import type { Threat } from '@/model';

const base = { name: 'Nia', type: 'wildcard', tracker: 'homefront' } as const;
const threat = (id: string, over: Partial<Threat> = {}): Threat => ({ id, ...base, ...over });
const path = (id: string) => `games/g1/threats/${id}`;
const rejected = vi.fn();
// The fields one updateDoc call wrote, as dotted text.
const written = () =>
  vi
    .mocked(updateDoc)
    .mock.calls.map(([, ...pairs]) =>
      Object.fromEntries(
        pairs.flatMap((_, i) =>
          i % 2 === 0 ? [[(pairs[i] as unknown as FieldPath & { segments: string[] }).segments.join('.'), pairs[i + 1]]] : [],
        ),
      ),
    );

beforeEach(() => {
  firestoreStore.reset();
  vi.mocked(updateDoc).mockClear();
  rejected.mockClear();
  firestoreStore.set('games/g1', { name: 'Game', createdAt: 1, characters: [], schemaVersion: 2 });
});

describe('addThreat', () => {
  it('stores the threat as a document of its own, after the ones already there', async () => {
    await addThreat('g1', threat('t1'), rejected);
    await addThreat('g1', threat('t2'), rejected);
    expect(firestoreStore.get(path('t1'))).toEqual({ id: 't1', ...base, order: 0 });
    expect(firestoreStore.get(path('t2'))).toMatchObject({ order: 1 });
  });

  it('does not add the same id twice, so a double tap adds one threat', async () => {
    await addThreat('g1', threat('t1'), rejected);
    await addThreat('g1', threat('t1', { name: 'Again' }), rejected);
    expect(firestoreStore.list('games/g1/threats')).toHaveLength(1);
    expect(firestoreStore.get(path('t1'))).toMatchObject({ name: 'Nia' });
  });

  it('leaves out a field that has no value', async () => {
    await addThreat('g1', { ...threat('t1'), instinct: undefined } as unknown as Threat, rejected);
    expect(firestoreStore.get(path('t1'))).not.toHaveProperty('instinct');
  });
});

describe('editThreat', () => {
  beforeEach(() => firestoreStore.set(path('t1'), { id: 't1', ...base, order: 3, instinct: 'to befriend spiders' }));

  it('sends the one field that changed, not the threat', async () => {
    await editThreat('g1', 't1', (t) => ({ ...t, tracker: 'nearby' }), rejected);
    expect(written()).toEqual([{ tracker: 'nearby' }]);
    expect(firestoreStore.get(path('t1'))).toMatchObject({ order: 3, tracker: 'nearby', instinct: 'to befriend spiders' });
  });

  it('keeps two quick edits of different fields', async () => {
    await editThreat('g1', 't1', (t) => ({ ...t, name: 'Nia the Younger' }), rejected);
    await editThreat('g1', 't1', (t) => ({ ...t, stakes: 'Can the link be broken?' }), rejected);
    expect(firestoreStore.get(path('t1'))).toMatchObject({ name: 'Nia the Younger', stakes: 'Can the link be broken?' });
  });

  it('writes the list of portents when one is ticked', async () => {
    const portents = [
      { id: 'p1', text: 'Sets up a shrine', done: false },
      { id: 'p2', text: 'Brings home a nailadd', done: false },
    ];
    await editThreat('g1', 't1', (t) => ({ ...t, portents }), rejected);
    await editThreat('g1', 't1', (t) => ({ ...t, portents: t.portents!.map((p, i) => (i === 0 ? { ...p, done: true } : p)) }), rejected);
    expect(firestoreStore.get(path('t1'))?.['portents']).toEqual([
      { id: 'p1', text: 'Sets up a shrine', done: true },
      { id: 'p2', text: 'Brings home a nailadd', done: false },
    ]);
  });

  it('crosses a threat off and takes it back', async () => {
    await editThreat('g1', 't1', (t) => ({ ...t, crossedOff: true }), rejected);
    expect(firestoreStore.get(path('t1'))).toMatchObject({ crossedOff: true });
    await editThreat('g1', 't1', (t) => ({ ...t, crossedOff: false }), rejected);
    expect(firestoreStore.get(path('t1'))).toMatchObject({ crossedOff: false });
  });

  it('writes nothing when nothing changed', async () => {
    await editThreat('g1', 't1', (t) => t, rejected);
    expect(updateDoc).not.toHaveBeenCalled();
  });

  it('fails loud when the threat was removed meanwhile', async () => {
    await expect(editThreat('g1', 'gone', (t) => t, rejected)).rejects.toThrow('Threat not found');
  });

  it('reports a write the server refuses', async () => {
    vi.mocked(updateDoc).mockRejectedValueOnce(new Error('permission-denied'));
    await editThreat('g1', 't1', (t) => ({ ...t, name: 'x' }), rejected);
    await vi.waitFor(() => expect(rejected).toHaveBeenCalled());
  });
});

describe('removeThreat', () => {
  it('deletes the document', async () => {
    firestoreStore.set(path('t1'), { id: 't1', ...base, order: 0 });
    await removeThreat('g1', 't1');
    expect(firestoreStore.has(path('t1'))).toBe(false);
  });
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
