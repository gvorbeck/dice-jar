import { beforeEach, describe, expect, it, vi } from 'vitest';
import { firestoreMockModule, firestoreStore } from '@/test/firestoreMock';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());

import { doc } from 'firebase/firestore';
import { addCharacter, logRoll, replaceGame } from '../gameV2';
import { characterStore } from '../characterStore';
import { gmStore } from '../gmStore';
import { ROLL_TEXT_MAX_LENGTH } from '../constants';
import { readImportFile } from '../gameBackup';
import { characterSchema, rollSchema, threatSchema } from '../documentSchemas';
import type { Character, LoggedRoll, Threat } from '@/model';

// What the app writes must be what the schemas of documentSchemas.ts hold: firestore.rules is written from them, and it refuses any other field in production.
const keysOf = (schema: { shape: object }) => [...Object.keys(schema.shape), 'order'].sort();

beforeEach(() => firestoreStore.reset());

describe('what the app writes against the schemas', () => {
  it('writes only the character fields the schema has', async () => {
    const character: Character = { id: 'c1', name: 'Ada', playbook: 'blessed', level: 2, data: { statStr: '+1' } };
    await addCharacter('g1', character, () => {});
    firestoreStore.set('games/g1', { name: 'x', schemaVersion: 2 });
    const store = characterStore({ ref: (g: string, id: string) => doc({} as never, 'games', g, 'characters', id) } as never);
    const sheet = (await store.load('g1', 'c1'))!;
    const followers = [{ id: 'f1' }];
    await store.save('g1', 'c1', { ...sheet, name: 'Renamed', data: { ...sheet.data, statHp: '4', playbookFeatures: { followers } } });
    expect(Object.keys(firestoreStore.get('games/g1/characters/c1')!).sort()).toEqual(keysOf(characterSchema));
  });

  it('writes only the roll fields the schema has, with every optional one set', async () => {
    const roll: LoggedRoll = {
      id: 'r1',
      characterId: 'c1',
      characterName: 'Ada',
      moveName: 'Fight',
      stat: 'STR',
      resource: '+Favor',
      dice: [3, 4, 6],
      dropped: 2,
      mod: 1,
      total: 8,
      mode: 'adv',
      burned: true,
      band: '7-9',
      notation: '3d6',
      breakdown: '[3, 4, (6)] + 1',
      createdAt: 5,
    };
    await logRoll('g1', roll, async () => {});
    expect(Object.keys(firestoreStore.get('games/g1/rolls/r1')!).sort()).toEqual(keysOf(rollSchema));
  });

  it('writes only the threat fields the schema has, with every optional one set', async () => {
    const threat: Threat = {
      id: 't1',
      name: 'Nia',
      type: 'wildcard',
      tracker: 'homefront',
      instinct: 'to befriend spiders',
      description: 'A girl.',
      portents: [{ id: 'p1', text: 'Sets up a shrine', done: false }],
      impendingDoom: 'It kills someone',
      stakes: 'Can the link be broken?',
      crossedOff: true,
    };
    firestoreStore.set('games/g1', { name: 'x', schemaVersion: 2 });
    const store = gmStore({ ref: () => doc({} as never, 'games', 'g1') } as never);
    await store.load('g1', 'gm');
    await store.save('g1', 'gm', { threatList: [threat] });
    await store.save('g1', 'gm', { threatList: [{ ...threat, tracker: 'nearby' }] });
    expect(Object.keys(firestoreStore.get('games/g1/threats/t1')!).sort()).toEqual(keysOf(threatSchema));
  });

  it('restores a backup that passes the import check into documents with only the fields the schema has', async () => {
    const character = { id: 'c1', name: 'Ada', playbook: 'blessed', level: 2, data: { statStr: '+1' } };
    const roll = {
      id: 'r1',
      characterId: 'c1',
      characterName: 'Ada',
      moveName: 'Fight',
      stat: 'STR',
      dice: [3, 4],
      mod: 1,
      total: 8,
      mode: 'normal',
      band: '7-9',
      createdAt: 5,
    };
    const game = { name: 'Back', createdAt: 1, characters: [character], diceRolls: [roll] };
    const check = await readImportFile(JSON.stringify({ format: 'hearthfire-game-export', version: 1, game }));
    expect(check.ok).toBe(true);
    firestoreStore.set('games/g1', { name: 'x', createdAt: 1, characters: [], schemaVersion: 2 });
    await replaceGame('g1', game);
    const stored = (path: string) => Object.keys(firestoreStore.get(path)!);
    expect(stored('games/g1/characters/c1').every((k) => keysOf(characterSchema).includes(k))).toBe(true);
    expect(stored('games/g1/rolls/r1').every((k) => keysOf(rollSchema).includes(k))).toBe(true);
  });

  it('restores a backup whose characters have no level, or a level written as text, with the level the rules require', async () => {
    firestoreStore.set('games/g1', { name: 'x', createdAt: 1, characters: [], schemaVersion: 2 });
    const characters = [
      { id: 'c1', name: 'Ada', playbook: 'blessed' },
      { id: 'c2', name: 'Bo', playbook: 'fox', level: '2' },
      { id: 'c3', name: 'Cy', playbook: 'fox', level: 4 },
    ];
    await replaceGame('g1', { name: 'Back', createdAt: 1, characters });
    expect([1, 2, 3].map((n) => firestoreStore.get(`games/g1/characters/c${n}`)!['level'])).toEqual([1, 2, 4]);
  });

  it('shortens a roll label to the length the rules allow, so a long custom move name still reaches the log', async () => {
    expect(ROLL_TEXT_MAX_LENGTH).toBe(rollSchema.shape.moveName.unwrap().unwrap().maxLength);
    const long = 'x'.repeat(ROLL_TEXT_MAX_LENGTH + 50);
    const roll = {
      id: 'r9',
      characterId: 'c1',
      characterName: long,
      moveName: long,
      resource: long,
      stat: 'STR',
      dice: [1],
      mod: 0,
      total: 1,
      mode: 'normal',
      band: null,
      createdAt: 1,
    } as LoggedRoll;
    await logRoll('g1', roll, () => {});
    const stored = firestoreStore.get('games/g1/rolls/r9')!;
    for (const field of ['characterName', 'moveName', 'resource'])
      expect((stored[field] as string).length, field).toBe(ROLL_TEXT_MAX_LENGTH);
  });

  it('does not cut an emoji in half when it shortens a roll label', async () => {
    const label = `${'x'.repeat(ROLL_TEXT_MAX_LENGTH - 1)}😀tail`; // the emoji straddles the limit
    const roll = {
      id: 'r8',
      characterId: 'c1',
      characterName: 'Ada',
      moveName: label,
      stat: 'STR',
      dice: [1],
      mod: 0,
      total: 1,
      mode: 'normal',
      band: null,
      createdAt: 1,
    };
    await logRoll('g1', roll as LoggedRoll, () => {});
    const moveName = firestoreStore.get('games/g1/rolls/r8')!['moveName'] as string;
    expect(moveName).toBe('x'.repeat(ROLL_TEXT_MAX_LENGTH - 1));
    expect(moveName).not.toMatch(/[\uD800-\uDBFF]$/);
  });
});
