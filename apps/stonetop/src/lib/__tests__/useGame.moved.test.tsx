import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { firestoreMockModule, firestoreStore } from '@/test/firestoreMock';
import { addToastSpy, toastModuleMock } from '@/test/toastMock';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());
vi.mock('@dice-jar/browser/toast', () => toastModuleMock());

import { useGame } from '../useGame';
import { assembleGame, splitGame } from '../gameShape';
import type { Character, LoggedRoll } from '@/model';

// Saves on a game kept in subcollections: what lands in which document, and what happens when two players act at once.

const V2 = 'games/new';

const char = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: `Char ${id}`,
  playbook: 'blessed',
  level: 2,
  data: {
    statStr: '+1',
    typeMoves: { 'blessed-rites-of-the-land': true },
    arcanaMinor: [{ id: '31', requirementsChecked: { req0: true } }],
    playbookFeatures: { sacredPouchTrait: 'sweet', sacredPouchIs: { a: 'x' } },
  },
  ...extra,
});
const roll = (id: string, createdAt: number, over: Record<string, unknown> = {}) => ({
  id,
  characterId: 'a',
  characterName: 'Char a',
  moveName: 'Fight',
  stat: 'STR',
  dice: [3, 4],
  mod: 1,
  total: 8,
  mode: 'normal',
  band: '7-9',
  createdAt,
  ...over,
});
const game = () => ({
  name: 'The Long Winter',
  createdAt: 5,
  characters: [char('a'), char('b'), char('c')],
  steading: { size: 'village', fortunes: 1 },
  notes: { gm: '<p>hi</p>' },
  diceRolls: [roll('r1', 10), roll('r2', 20)],
});

const seed = () => {
  firestoreStore.reset();
  const r = splitGame(game());
  if (!r.ok) throw new Error('fixture does not split');
  firestoreStore.set(V2, r.split.game);
  r.split.characters.forEach((c) => firestoreStore.set(`${V2}/characters/${c.id}`, c.data));
  r.split.rolls.forEach((c) => firestoreStore.set(`${V2}/rolls/${c.id}`, c.data));
};

const stored = (path: string) => firestoreStore.list(path).map(({ id, data }) => ({ id, data }));
// The game put back into one document, to assert on.
const movedAsOneDocument = () =>
  assembleGame(firestoreStore.get(V2)!, stored(`${V2}/characters`), stored(`${V2}/rolls`), stored(`${V2}/threats`));

const renderBoth = async () => {
  const moved = renderHook(() => useGame('new'));
  await waitFor(() => expect(moved.result.current.loading).toBe(false));
  return { moved };
};

type Api = ReturnType<typeof useGame>;
// Runs a save on the game.
const save = async (moved: { result: { current: Api } }, run: (api: Api) => Promise<void>) => {
  await act(async () => {
    await run(moved.result.current);
  });
};

beforeEach(() => {
  seed();
  addToastSpy.mockClear();
});

describe('saves', () => {
  it('adds a character, once even if added twice', async () => {
    const { moved } = await renderBoth();
    await save(moved, (api) => api.addCharacter(char('d') as unknown as Character));
    await save(moved, (api) => api.addCharacter(char('d') as unknown as Character));
    expect(stored(`${V2}/characters`).map((c) => c.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('does not rewrite a character that is added a second time', async () => {
    const { moved } = await renderBoth();
    await save(moved, (api) => api.addCharacter(char('d') as unknown as Character));
    await save(moved, (api) => api.updateCharacterName('d', 'Renamed since'));
    await save(moved, (api) => api.addCharacter(char('d') as unknown as Character)); // a retry that lands late
    expect(firestoreStore.get(`${V2}/characters/d`)).toMatchObject({ name: 'Renamed since', order: 3 });
  });

  it('removes a character', async () => {
    const { moved } = await renderBoth();
    await save(moved, (api) => api.removeCharacter('b'));
    expect(stored(`${V2}/characters`).map((c) => c.id)).toEqual(['a', 'c']);
  });

  it('fills a default only where the server has none, so a value another device saved is never reset', async () => {
    const { moved } = await renderBoth();
    await save(moved, (api) => api.updateCharacterData('a', { statXp: '3' }));
    // What the sheet writes when it opens from a copy that predates that save.
    await save(moved, (api) => api.updateCharacterData('a', { statXp: '0', statHp: '5' }, true));
    const data = (movedAsOneDocument()['characters'] as { data: Record<string, string> }[])[0]!.data;
    expect(data).toMatchObject({ statXp: '3', statHp: '5' });
  });

  it('merges a data patch: nested maps, arcana by id, and a deleted feature key', async () => {
    const { moved } = await renderBoth();
    await save(moved, (api) =>
      api.updateCharacterData('a', {
        statStr: '+2',
        typeMoves: { 'blessed-trackless-step': true },
        arcanaMinor: [
          { id: '31', requirementsChecked: { req1: true } },
          { id: '52', requirementsChecked: {} },
        ],
        deleteFeatureKeys: ['sacredPouchTrait'],
      }),
    );
    const a = movedAsOneDocument()['characters'] as { id: string; data: { typeMoves: object } }[];
    expect(a[0]!.data.typeMoves).toEqual({ 'blessed-rites-of-the-land': true, 'blessed-trackless-step': true });
  });

  it('reorders the party', async () => {
    const { moved } = await renderBoth();
    await save(moved, (api) => api.reorderCharacters([char('c'), char('a'), char('b')] as unknown as Character[]));
    expect(
      stored(`${V2}/characters`)
        .sort((x, y) => Number(x.data['order']) - Number(y.data['order']))
        .map((c) => c.id),
    ).toEqual(['c', 'a', 'b']);
  });

  it('keeps a character another player added while this tab was reordering, after the named ones', async () => {
    const { moved } = await renderBoth();
    await save(moved, (api) => api.addCharacter(char('d') as unknown as Character));
    await save(moved, (api) => api.reorderCharacters([char('b'), char('a')] as unknown as Character[]));
    expect((movedAsOneDocument()['characters'] as { id: string }[]).map((c) => c.id)).toEqual(['b', 'a', 'c', 'd']);
  });

  it('puts the named characters first and moves every other one after them', async () => {
    const { moved } = await renderBoth();
    await save(moved, (api) => api.addCharacter(char('d') as unknown as Character));
    await save(moved, (api) => api.reorderCharacters([char('c'), char('b')] as unknown as Character[]));
    expect((movedAsOneDocument()['characters'] as { id: string }[]).map((c) => c.id)).toEqual(['c', 'b', 'a', 'd']);
  });

  it('logs a roll, and edits it in place by id', async () => {
    const { moved } = await renderBoth();
    await save(moved, (api) => api.logRoll(roll('r3', 30) as unknown as LoggedRoll));
    await save(moved, (api) => api.logRoll(roll('r3', 30, { mode: 'adv', dice: [2, 5, 6], total: 12 }) as unknown as LoggedRoll));
    expect(
      stored(`${V2}/rolls`)
        .map((r) => r.id)
        .sort(),
    ).toEqual(['r1', 'r2', 'r3']);
  });

  it('lists rolls by when they were made, also after an older one is edited and gets a new time', async () => {
    const { moved } = await renderBoth();
    await save(moved, (api) => api.logRoll(roll('r1', 50, { mode: 'adv' }) as unknown as LoggedRoll));
    expect((movedAsOneDocument()['diceRolls'] as { id: string }[]).map((r) => r.id)).toEqual(['r2', 'r1']);
  });

  it('keeps every roll', async () => {
    const { moved } = await renderBoth();
    const before = stored(`${V2}/rolls`).length;
    for (let i = 0; i < 55; i++) {
      await save(moved, (api) => api.logRoll(roll(`n${i}`, 100 + i) as unknown as LoggedRoll));
    }
    expect(stored(`${V2}/rolls`)).toHaveLength(before + 55);
  });

  it('restores a backup over a game with a long roll log, leaving none of its rolls', async () => {
    for (let i = 0; i < 600; i++) firestoreStore.set(`${V2}/rolls/old${i}`, { ...roll(`old${i}`, i + 1), order: i });
    const { moved } = await renderBoth();
    const backup = { name: 'Restored', createdAt: 9, characters: [char('x')], diceRolls: [roll('q1', 1)] };
    await save(moved, (api) => api.replaceGameData(structuredClone(backup)));
    expect(stored(`${V2}/rolls`).map((c) => c.id)).toEqual(['q1']);
  });

  it('restores a backup over the game, leaving nothing of what was there', async () => {
    const { moved } = await renderBoth();
    const backup = { name: 'Restored', createdAt: 9, characters: [char('x'), char('y')], diceRolls: [roll('q1', 1)] };
    await save(moved, (api) => api.replaceGameData(structuredClone(backup)));
    expect(
      stored(`${V2}/characters`)
        .map((c) => c.id)
        .sort(),
    ).toEqual(['x', 'y']);
    expect(stored(`${V2}/rolls`).map((c) => c.id)).toEqual(['q1']);
  });

  it('keeps premium and the password on a game it restores over', async () => {
    const { moved } = await renderBoth();
    firestoreStore.set(V2, { ...firestoreStore.get(V2)!, supporterUntil: 5, locked: true });
    await save(moved, (api) => api.replaceGameData({ name: 'Restored', createdAt: 9, characters: [char('x')] }));
    expect(firestoreStore.get(V2)).toMatchObject({ name: 'Restored', supporterUntil: 5, locked: true });
  });
});

describe('a game never saves into the arrays', () => {
  it('keeps characters and diceRolls out of the game document through every kind of save', async () => {
    const { moved } = await renderBoth();
    const api = () => moved.result.current;
    await act(async () => {
      await api().addCharacter(char('d') as unknown as Character);
      await api().updateCharacterName('a', 'Ada');
      await api().logRoll(roll('r9', 99) as unknown as LoggedRoll);
      await api().reorderCharacters([char('d'), char('a')] as unknown as Character[]);
      await api().removeCharacter('c');
      await api().updateSteading({ fortunes: 2 });
    });
    const doc = firestoreStore.get(V2)!;
    expect(doc['characters']).toEqual([]);
    expect('diceRolls' in doc).toBe(false);
    expect(doc['schemaVersion']).toBe(2);
  });

  it('says so when the character being saved has been removed, instead of reporting Saved', async () => {
    const { moved } = await renderBoth();
    firestoreStore.delete(`${V2}/characters/b`);
    await act(async () => {
      await expect(moved.result.current.updateCharacterName('b', 'Gone')).rejects.toThrow('Character not found');
    });
    expect(firestoreStore.has(`${V2}/characters/b`)).toBe(false);
  });

  it('refuses a backup it cannot carry over exactly, and changes nothing', async () => {
    const { moved } = await renderBoth();
    const before = movedAsOneDocument();
    await act(async () => {
      await expect(moved.result.current.replaceGameData({ name: 'x', createdAt: 1, characters: [{ name: 'no id' }] })).rejects.toThrow(
        "can't be restored",
      );
    });
    expect(movedAsOneDocument()).toEqual(before);
  });
});

describe('two players at once', () => {
  it('two rolls logged together on a long log both land, and nothing is deleted', async () => {
    const full = Array.from({ length: 50 }, (_, i) => roll(`f${i}`, 1000 + i));
    const r = splitGame({ ...game(), diceRolls: full });
    if (!r.ok) throw new Error('fixture does not split');
    r.split.rolls.forEach((c) => firestoreStore.set(`${V2}/rolls/${c.id}`, c.data));
    for (const id of stored(`${V2}/rolls`).map((x) => x.id)) if (!id.startsWith('f')) firestoreStore.delete(`${V2}/rolls/${id}`);
    const { moved } = await renderBoth();
    await act(async () => {
      await Promise.all([
        moved.result.current.logRoll(roll('p1', 5000) as unknown as LoggedRoll),
        moved.result.current.logRoll(roll('p2', 5001) as unknown as LoggedRoll),
      ]);
    });
    const ids = stored(`${V2}/rolls`).map((x) => x.id);
    expect(ids).toHaveLength(52);
    expect(ids).toEqual(expect.arrayContaining(['p1', 'p2']));
  });

  it('a restore sweeps up a character another player added while it was running', async () => {
    const { moved } = await renderBoth();
    const { getDocs } = await import('firebase/firestore');
    const real = vi.mocked(getDocs).getMockImplementation()!;
    let added = false;
    vi.mocked(getDocs).mockImplementation(async (ref) => {
      const result = await real(ref);
      if (!added && (ref as unknown as { path: string }).path.endsWith('/characters')) {
        added = true;
        firestoreStore.setQuietly(`${V2}/characters/late`, { id: 'late', name: 'Late', playbook: 'heavy', order: 9 });
      }
      return result;
    });
    await act(async () => {
      await moved.result.current.replaceGameData({ name: 'Back', createdAt: 1, characters: [char('z')] });
    });
    vi.mocked(getDocs).mockImplementation(real);
    expect(stored(`${V2}/characters`).map((c) => c.id)).toEqual(['z']);
  });
});

describe('a reorder while another player removes someone', () => {
  it('still saves the order of everyone who is left', async () => {
    const { moved } = await renderBoth();
    const { getDocsFromCache } = await import('firebase/firestore');
    const real = vi.mocked(getDocsFromCache).getMockImplementation()!;
    let removed = false;
    vi.mocked(getDocsFromCache).mockImplementation(async (ref) => {
      const result = await real(ref);
      // The other player removes "b" after this tab has read the party and before it writes.
      if (!removed && (ref as unknown as { path: string }).path.endsWith('/characters')) {
        removed = true;
        firestoreStore.delete(`${V2}/characters/b`);
      }
      return result;
    });
    await act(async () => {
      await moved.result.current.reorderCharacters([char('c'), char('b'), char('a')] as unknown as Character[]);
    });
    vi.mocked(getDocsFromCache).mockImplementation(real);
    await waitFor(() =>
      expect(
        stored(`${V2}/characters`)
          .map((c) => c.id)
          .sort(),
      ).toEqual(['a', 'c']),
    );
    expect(addToastSpy).not.toHaveBeenCalled();
    expect(
      stored(`${V2}/characters`)
        .sort((x, y) => Number(x.data['order']) - Number(y.data['order']))
        .map((c) => c.id),
    ).toEqual(['c', 'a']);
  });
});

describe('two restores at once', () => {
  it('the second one stops without changing anything when another restore landed after it started reading', async () => {
    const { moved } = await renderBoth();
    const { getDocs } = await import('firebase/firestore');
    const real = vi.mocked(getDocs).getMockImplementation()!;
    let reads = 0;
    vi.mocked(getDocs).mockImplementation(async (ref) => {
      // Restore B commits while A is still reading the party.
      if (++reads === 1) firestoreStore.setQuietly(V2, { ...firestoreStore.get(V2)!, name: 'From B', restoreToken: 'B' });
      return real(ref);
    });
    const before = stored(`${V2}/characters`).map((c) => c.id);
    await act(async () => {
      await expect(moved.result.current.replaceGameData({ name: 'From A', createdAt: 1, characters: [char('z')] })).rejects.toThrow();
    });
    vi.mocked(getDocs).mockImplementation(real);
    expect(addToastSpy).toHaveBeenCalledWith(expect.stringContaining('Someone else restored'), 'error');
    expect(firestoreStore.get(V2)!['name']).toBe('From B');
    expect(stored(`${V2}/characters`).map((c) => c.id)).toEqual(before);
  });
});

describe('two restores at once, cleaning up', () => {
  it('the clean-up of one never deletes what a later restore wrote', async () => {
    const { moved } = await renderBoth();
    const { getDocs } = await import('firebase/firestore');
    const real = vi.mocked(getDocs).getMockImplementation()!;
    let reads = 0;
    vi.mocked(getDocs).mockImplementation(async (ref) => {
      // Restore A has committed (it read the characters, rolls and threats first); before it sweeps, restore B commits a different backup.
      if (++reads === 4) {
        firestoreStore.setQuietly(V2, { ...firestoreStore.get(V2)!, name: 'From B', restoreToken: 'B' });
        firestoreStore.delete(`${V2}/characters/z`);
        firestoreStore.setQuietly(`${V2}/characters/b1`, { id: 'b1', name: 'B', playbook: 'heavy', order: 0 });
      }
      return real(ref);
    });
    await act(async () => {
      await moved.result.current.replaceGameData({ name: 'From A', createdAt: 1, characters: [char('z')] });
    });
    vi.mocked(getDocs).mockImplementation(real);
    expect(stored(`${V2}/characters`).map((c) => c.id)).toEqual(['b1']);
    expect(firestoreStore.get(V2)!['name']).toBe('From B');
  });

  it('keeps the restore marker out of the game the app and exports see', async () => {
    const { moved } = await renderBoth();
    await act(async () => {
      await moved.result.current.replaceGameData({ name: 'Back', createdAt: 1, characters: [] });
    });
    expect(firestoreStore.get(V2)!['restoreToken']).toEqual(expect.any(String));
    expect(movedAsOneDocument()).not.toHaveProperty('restoreToken');
  });
});

describe('a restore that cannot go ahead says why', () => {
  it('names the problem with a backup a moved game cannot take', async () => {
    const { moved } = await renderBoth();
    await act(async () => {
      await expect(moved.result.current.replaceGameData({ name: 'x', createdAt: 1, characters: [{ name: 'no id' }] })).rejects.toThrow();
    });
    expect(addToastSpy).toHaveBeenCalledWith(expect.stringContaining("can't be restored"), 'error');
  });
});

describe('exporting a moved game', () => {
  it('reads again until two passes agree, so a restore running meanwhile cannot leave a mix', async () => {
    seed();
    const { readMovedGame } = await import('../gameV2');
    const { getDocs } = await import('firebase/firestore');
    const real = vi.mocked(getDocs).getMockImplementation()!;
    let calls = 0;
    vi.mocked(getDocs).mockImplementation(async (ref) => {
      // Changes the game between the first pass and the second.
      if (++calls === 3) firestoreStore.setQuietly(`${V2}/characters/mid`, { id: 'mid', name: 'Mid', playbook: 'heavy', order: 9 });
      return real(ref);
    });
    const out = await readMovedGame('new');
    vi.mocked(getDocs).mockImplementation(real);
    expect((out['characters'] as { id: string }[]).map((c) => c.id)).toContain('mid');
  });

  // Firebase bills for each document read, and the roll log is by far the longest part of a game.
  it('reads the roll log one time, even while the table rolls', async () => {
    seed();
    const { readMovedGame } = await import('../gameV2');
    const { getDocs } = await import('firebase/firestore');
    const real = vi.mocked(getDocs).getMockImplementation()!;
    const read: string[] = [];
    let n = 0;
    vi.mocked(getDocs).mockImplementation(async (ref) => {
      read.push((ref as unknown as { path: string }).path);
      firestoreStore.setQuietly(`${V2}/rolls/churn${n++}`, { id: `churn${n}`, characterId: 'a', createdAt: n, order: n });
      return real(ref);
    });
    await readMovedGame('new');
    vi.mocked(getDocs).mockImplementation(real);
    expect(read.filter((path) => path.endsWith('/rolls'))).toHaveLength(1);
  });

  // A restore changes the party first and deletes the old rolls later, so only the log itself shows that it has not finished.
  it('reads a restored game again until the roll log agrees too', async () => {
    seed();
    firestoreStore.setQuietly(V2, { ...firestoreStore.get(V2)!, restoreToken: 't1' });
    const { readMovedGame } = await import('../gameV2');
    const { getDocs } = await import('firebase/firestore');
    const real = vi.mocked(getDocs).getMockImplementation()!;
    let reads = 0;
    vi.mocked(getDocs).mockImplementation(async (ref) => {
      const out = await real(ref);
      if ((ref as unknown as { path: string }).path.endsWith('/rolls') && !reads++)
        firestoreStore.setQuietly(`${V2}/rolls/late`, { id: 'late', characterId: 'a', createdAt: -1e8, order: 9 });
      return out;
    });
    const out = await readMovedGame('new');
    vi.mocked(getDocs).mockImplementation(real);
    expect((out['diceRolls'] as { id: string }[]).map((r) => r.id)).toContain('late');
  });

  it('exports a restored game while the table rolls, one player with a slow clock', async () => {
    seed();
    const now = Date.now();
    firestoreStore.setQuietly(`${V2}/rolls/fast`, { id: 'fast', characterId: 'a', createdAt: now, order: now });
    firestoreStore.setQuietly(V2, { ...firestoreStore.get(V2)!, restoreToken: 't1' });
    const { readMovedGame } = await import('../gameV2');
    const { getDocs } = await import('firebase/firestore');
    const real = vi.mocked(getDocs).getMockImplementation()!;
    let n = 0;
    vi.mocked(getDocs).mockImplementation(async (ref) => {
      const at = now - 60_000 + ++n;
      firestoreStore.setQuietly(`${V2}/rolls/new${n}`, { id: `new${n}`, characterId: 'a', createdAt: at, order: at });
      return real(ref);
    });
    await expect(readMovedGame('new')).resolves.toBeDefined();
    vi.mocked(getDocs).mockImplementation(real);
  });

  it('gives up with a clear message if the game never stops changing', async () => {
    seed();
    const { readMovedGame } = await import('../gameV2');
    const { getDocs } = await import('firebase/firestore');
    const real = vi.mocked(getDocs).getMockImplementation()!;
    let n = 0;
    vi.mocked(getDocs).mockImplementation(async (ref) => {
      firestoreStore.setQuietly(`${V2}/characters/churn`, { id: 'churn', name: `Churn ${n++}`, playbook: 'heavy', order: 9 });
      return real(ref);
    });
    await expect(readMovedGame('new')).rejects.toThrow('kept changing');
    vi.mocked(getDocs).mockImplementation(real);
  });
});
