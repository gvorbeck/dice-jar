import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { firestoreMockModule, firestoreStore } from '@/test/firestoreMock';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());

// The parser is written to never throw, so the "contents couldn't be read" branch is
// unreachable through real data. Wrap it so one test can force the failure it guards.
const parseState = vi.hoisted(() => ({ throws: false }));
vi.mock('@/lib/gameParsing', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/gameParsing')>();
  return {
    ...actual,
    parseGameSession: (raw: Record<string, unknown>, id: string) => {
      if (parseState.throws) throw new Error('forced parse failure');
      return actual.parseGameSession(raw, id);
    },
  };
});

import { EXPORT_FORMAT, EXPORT_VERSION } from '../gameBackupFormat';
import { splitGame } from '../gameShape';
import { characterSchema, gameSchema, rollSchema, threatSchema } from '../documentSchemas';
import { buildEnvelope, exportFilename, exportGame, readImportFile, readRawGame } from '../gameBackup';

const EXPORTED_AT = new Date('2026-08-17T14:30:00.000Z');

const character = (id: string, name: string) => ({
  id,
  name,
  playbook: 'blessed',
  level: 3,
  data: { str: 1 },
});

const threat = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  name: `Threat ${id}`,
  type: 'beast',
  tracker: 'nearby',
  ...over,
});

const roll = (id: string) => ({
  id,
  characterId: 'char-1',
  createdAt: 1_700_000_000_000,
  stat: 'STR',
  mode: 'normal',
  dice: [3, 4],
  mod: 1,
  total: 8,
});

const gameDoc = (overrides: Record<string, unknown> = {}) => ({
  name: 'The Long Winter',
  createdAt: 1_700_000_000_000,
  characters: [character('char-1', 'Alder')],
  ...overrides,
});

const envelopeFor = (game: Record<string, unknown>, overrides: Record<string, unknown> = {}) => ({
  format: EXPORT_FORMAT,
  version: EXPORT_VERSION,
  exportedAt: EXPORTED_AT.toISOString(),
  gameId: 'long-winter',
  gameName: 'The Long Winter',
  game,
  ...overrides,
});

beforeEach(() => {
  firestoreStore.reset();
  parseState.throws = false;
});

describe('buildEnvelope', () => {
  it('wraps the raw doc without reshaping it', () => {
    const game = gameDoc();
    const envelope = buildEnvelope('long-winter', game, EXPORTED_AT);

    expect(envelope).toEqual({
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      exportedAt: '2026-08-17T14:30:00.000Z',
      gameId: 'long-winter',
      gameName: 'The Long Winter',
      game,
    });
  });

  it('falls back to an empty name when the doc has no usable one', () => {
    expect(buildEnvelope('g1', { name: 42 }, EXPORTED_AT).gameName).toBe('');
    expect(buildEnvelope('g1', {}, EXPORTED_AT).gameName).toBe('');
  });
});

describe('exportFilename', () => {
  it('prefers the game name, slugified, over the id', () => {
    expect(exportFilename('long-winter', 'The Long Winter!', EXPORTED_AT)).toBe('hearthfire-the-long-winter-2026-08-17.json');
  });

  it('falls back to the id when the name is empty or unslugifiable', () => {
    expect(exportFilename('long-winter', '', EXPORTED_AT)).toBe('hearthfire-long-winter-2026-08-17.json');
    expect(exportFilename('long-winter', '!!!', EXPORTED_AT)).toBe('hearthfire-long-winter-2026-08-17.json');
  });

  it('falls back to "game" when neither name nor id slugifies', () => {
    expect(exportFilename('!!!', '!!!', EXPORTED_AT)).toBe('hearthfire-game-2026-08-17.json');
  });

  it('tags the file with a suffix when one is given', () => {
    expect(exportFilename('long-winter', 'The Long Winter', EXPORTED_AT, 'before-import')).toBe(
      'hearthfire-the-long-winter-before-import-2026-08-17.json',
    );
  });
});

describe('readRawGame', () => {
  it('returns the document verbatim, including fields the parser would drop', async () => {
    const raw = gameDoc({ someFutureField: { nested: true }, iWonder: 'Ogres' });
    firestoreStore.setGame('games/long-winter', raw);

    await expect(readRawGame('long-winter')).resolves.toEqual(raw);
  });

  it('throws when the game does not exist', async () => {
    await expect(readRawGame('missing')).rejects.toThrow('Game not found');
  });
});

describe('exportGame', () => {
  let createObjectURL: ReturnType<typeof vi.fn>;
  let revokeObjectURL: ReturnType<typeof vi.fn>;
  let click: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    createObjectURL = vi.fn(() => 'blob:mock');
    revokeObjectURL = vi.fn();
    // jsdom implements neither of these, and the anchor click would try to navigate.
    // Defined on URL directly rather than via stubGlobal so the cleanup below can remove
    // them again — stubGlobal would restore the same mutated URL object.
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true });
    click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  afterEach(async () => {
    Reflect.deleteProperty(URL, 'createObjectURL');
    Reflect.deleteProperty(URL, 'revokeObjectURL');
    click.mockRestore();
  });

  it('downloads a named file and leaves nothing in the DOM', async () => {
    firestoreStore.setGame('games/long-winter', gameDoc({ someFutureField: 'kept' }));

    const filename = await exportGame('long-winter');

    expect(filename).toMatch(/^hearthfire-the-long-winter-\d{4}-\d{2}-\d{2}\.json$/);
    expect(click).toHaveBeenCalledOnce();
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(document.querySelector('a')).toBeNull();
  });

  it('round-trips through readImportFile with every field intact', async () => {
    const raw = gameDoc({ steading: { size: 'village', fortunes: [1, 2] } });
    firestoreStore.setGame('games/long-winter', raw);

    await exportGame('long-winter');

    const blob = createObjectURL.mock.calls[0]![0]! as Blob;
    const check = await readImportFile(await blob.text());

    expect(check.ok).toBe(true);
    if (!check.ok) return;
    expect(check.envelope.gameId).toBe('long-winter');
    expect(check.envelope.game).toEqual(raw);
  });

  it('leaves premium and the password out of the file, so it imports into any game', async () => {
    const raw = gameDoc();
    firestoreStore.setGame('games/long-winter', { ...raw, supporterUntil: 5, locked: true });
    await exportGame('long-winter');

    const blob = createObjectURL.mock.calls[0]![0]! as Blob;
    const check = await readImportFile(await blob.text());
    expect(check.ok).toBe(true);
    if (!check.ok) return;
    expect(check.envelope.game).toEqual(raw);
  });

  it('exports the game in the one-document shape, so the file imports into any game', async () => {
    const original = gameDoc({ steading: { size: 'village' } });
    const split = splitGame(original);
    if (!split.ok) throw new Error('fixture does not split');
    firestoreStore.set('games/long-winter', split.split.game);
    split.split.characters.forEach((c) => firestoreStore.set(`games/long-winter/characters/${c.id}`, c.data));

    await exportGame('long-winter');

    const blob = createObjectURL.mock.calls[0]![0]! as Blob;
    const check = await readImportFile(await blob.text());
    expect(check.ok).toBe(true);
    if (!check.ok) return;
    expect(check.envelope.game).toEqual(original);
    expect(check.envelope.game).not.toHaveProperty('schemaVersion');
  });

  it('applies the suffix to the safety copy', async () => {
    firestoreStore.setGame('games/long-winter', gameDoc());

    await expect(exportGame('long-winter', 'before-import')).resolves.toMatch(
      /^hearthfire-the-long-winter-before-import-\d{4}-\d{2}-\d{2}\.json$/,
    );
  });

  it('does not download anything when the game is missing', async () => {
    await expect(exportGame('missing')).rejects.toThrow('Game not found');
    expect(click).not.toHaveBeenCalled();
  });
});

describe('readImportFile — rejections', () => {
  it('rejects invalid JSON', async () => {
    const check = await readImportFile('{ not json');
    expect(check).toEqual({ ok: false, error: expect.stringContaining("isn't valid JSON") });
  });

  it('rejects a JSON value that is not an object', async () => {
    expect((await readImportFile('[]')).ok).toBe(false);
    expect((await readImportFile('"hearthfire-game-export"')).ok).toBe(false);
    expect((await readImportFile('null')).ok).toBe(false);
  });

  it('rejects a file with a missing or wrong format marker', async () => {
    const game = gameDoc();
    expect((await readImportFile(JSON.stringify({ version: 1, game }))).ok).toBe(false);
    const wrong = await readImportFile(JSON.stringify(envelopeFor(game, { format: 'something-else' })));
    expect(wrong).toEqual({ ok: false, error: expect.stringContaining("doesn't look like a Hearthfire game backup") });
  });

  it('rejects a non-numeric version', async () => {
    const check = await readImportFile(JSON.stringify(envelopeFor(gameDoc(), { version: '1' })));
    expect(check).toEqual({ ok: false, error: expect.stringContaining('missing its version number') });
  });

  it('rejects a version newer than this build understands', async () => {
    const check = await readImportFile(JSON.stringify(envelopeFor(gameDoc(), { version: EXPORT_VERSION + 1 })));
    expect(check).toEqual({ ok: false, error: expect.stringContaining(`format v${EXPORT_VERSION + 1}`) });
  });

  it.each([
    ['a name that is not a string', { name: 7 }],
    ['no createdAt', { createdAt: undefined }],
    ['more than 20 characters', { characters: Array.from({ length: 21 }, (_, i) => ({ id: `c${i}`, playbook: 'blessed' })) }],
  ])('rejects a backup with %s, which the database rules would refuse', async (_label, over) => {
    const check = await readImportFile(JSON.stringify(envelopeFor(gameDoc(over))));
    expect(check).toEqual({ ok: false, error: expect.stringContaining("can't be restored") });
  });

  it('accepts an older version', async () => {
    const check = await readImportFile(JSON.stringify(envelopeFor(gameDoc(), { version: 0 })));
    expect(check.ok).toBe(true);
    if (check.ok) expect(check.envelope.version).toBe(0);
  });

  it('rejects a missing or non-object game payload', async () => {
    expect((await readImportFile(JSON.stringify(envelopeFor(gameDoc(), { game: undefined })))).ok).toBe(false);
    const arrayGame = await readImportFile(JSON.stringify(envelopeFor(gameDoc(), { game: [] })));
    expect(arrayGame).toEqual({ ok: false, error: expect.stringContaining('no game data') });
  });

  it('rejects an array nested inside an array, however deep', async () => {
    const shallow = await readImportFile(JSON.stringify(envelopeFor({ tags: [['a']] })));
    expect(shallow).toEqual({ ok: false, error: expect.stringContaining('array inside an array') });

    const deep = await readImportFile(
      JSON.stringify(
        envelopeFor(
          gameDoc({
            characters: [character('char-1', 'Alder'), { id: 'c2', gear: [{ parts: [[1]] }] }],
          }),
        ),
      ),
    );
    expect(deep.ok).toBe(false);
  });

  it('rejects a payload over the Firestore document ceiling', async () => {
    const check = await readImportFile(JSON.stringify(envelopeFor(gameDoc({ iWonder: 'x'.repeat(1_000_001) }))));
    expect(check).toEqual({ ok: false, error: expect.stringContaining('KB limit for a single game') });
  });

  // A moved game stores one document per character and roll, so its export can be well over one document in total.
  it('accepts a backup whose total is over one document but whose every piece fits', async () => {
    const big = 'x'.repeat(300_000);
    const characters = Array.from({ length: 4 }, (_, i) => ({ ...character(`c${i}`, 'Big'), data: { notes: big } }));
    const check = await readImportFile(JSON.stringify(envelopeFor(gameDoc({ characters }))));
    expect(check.ok).toBe(true);
  });

  it('accepts a backup whose threats together are over one document but each fits', async () => {
    const threatList = Array.from({ length: 300 }, (_, i) => threat(`t${i}`, { description: 'x'.repeat(4000) }));
    expect((await readImportFile(JSON.stringify(envelopeFor(gameDoc({ threatList }))))).ok).toBe(true);
  });

  it('reads a backup with a very long list of rolls without running out of arguments', async () => {
    const rolls = Array.from({ length: 200_000 }, (_, i) => ({ id: `r${i}` }));
    await expect(readImportFile(JSON.stringify(envelopeFor(gameDoc({ diceRolls: rolls }))))).resolves.toBeDefined();
  });

  it('refuses a backup with a single character over the document limit', async () => {
    const check = await readImportFile(
      JSON.stringify(envelopeFor(gameDoc({ characters: [{ ...character('c0', 'Big'), data: { notes: 'x'.repeat(1_000_001) } }] }))),
    );
    expect(check).toEqual({ ok: false, error: expect.stringContaining('KB limit') });
  });

  it('rejects a payload the app parser cannot read', async () => {
    parseState.throws = true;
    const check = await readImportFile(JSON.stringify(envelopeFor(gameDoc())));
    expect(check).toEqual({ ok: false, error: expect.stringContaining("couldn't be read") });
  });
});

describe('readImportFile — success', () => {
  it('summarizes the payload for the confirm dialog', async () => {
    const game = gameDoc({
      characters: [character('char-1', 'Alder'), character('char-2', 'Bram')],
      diceRolls: [roll('r1'), roll('r2'), roll('r3')],
      steading: { size: 'village' },
    });
    const text = JSON.stringify(envelopeFor(game));

    const check = await readImportFile(text);

    expect(check.ok).toBe(true);
    if (!check.ok) return;
    expect(check.summary).toEqual({
      characters: 2,
      rolls: 3,
      threats: 0,
      hasSteading: true,
      bytes: new TextEncoder().encode(JSON.stringify(game)).length,
    });
  });

  it('counts the threats of the backup', async () => {
    const threatList = [threat('t1'), threat('t2')];
    const check = await readImportFile(JSON.stringify(envelopeFor(gameDoc({ threatList }))));
    expect(check.ok && check.summary.threats).toBe(2);
  });

  it('reports zero counts and no steading for a bare game', async () => {
    const check = await readImportFile(JSON.stringify(envelopeFor({ name: 'Empty', createdAt: 1, characters: [] })));

    expect(check.ok).toBe(true);
    if (!check.ok) return;
    expect(check.summary.characters).toBe(0);
    expect(check.summary.rolls).toBe(0);
    expect(check.summary.threats).toBe(0);
    expect(check.summary.hasSteading).toBe(false);
  });

  it('refuses a backup with a malformed character or roll, naming it, rather than dropping it silently or failing at restore', async () => {
    const badCharacter = await readImportFile(
      JSON.stringify(envelopeFor(gameDoc({ characters: [character('char-1', 'Alder'), { id: 'c2', name: 'No playbook' }] }))),
    );
    expect(badCharacter).toEqual({ ok: false, error: expect.stringContaining('character 2') });
    const badRoll = await readImportFile(JSON.stringify(envelopeFor(gameDoc({ diceRolls: [roll('r1'), { id: 'r2' }] }))));
    expect(badRoll).toEqual({ ok: false, error: expect.stringContaining('roll 2') });
  });

  it('carries the raw game through untouched', async () => {
    const game = gameDoc({ steading: { size: 'village' }, iWonder: 'Ogres' });
    const check = await readImportFile(JSON.stringify(envelopeFor(game)));

    expect(check.ok).toBe(true);
    if (!check.ok) return;
    expect(check.envelope.game).toEqual(game);
  });

  it('refuses a field the rules would reject, naming it, instead of failing at restore', async () => {
    const check = await readImportFile(JSON.stringify(envelopeFor(gameDoc({ someFutureField: 1, another: 2 }))));
    expect(check.ok).toBe(false);
    if (check.ok) return;
    expect(check.error).toContain('someFutureField, another');
  });

  it.each([
    [
      'a field the rules do not list',
      { characters: [{ id: 'c1', name: 'Ada', playbook: 'blessed', level: 1, surprise: 1 }] },
      'character 1',
    ],
    ['a level out of range', { characters: [{ id: 'c1', name: 'Ada', playbook: 'blessed', level: 101 }] }, 'needs a level'],
    [
      'a level that is not a number, even as text',
      { characters: [{ id: 'c1', name: 'Ada', playbook: 'blessed', level: 'high' }] },
      'needs a level',
    ],
    [
      'a roll notation over 2000 characters',
      { diceRolls: [{ id: 'r1', characterId: 'c1', createdAt: 1, notation: 'x'.repeat(2001) }] },
      'working that is too long',
    ],
    [
      'a name over 200 characters',
      { characters: [{ id: 'c1', name: 'x'.repeat(201), playbook: 'blessed', level: 1 }] },
      'name of up to 200',
    ],
    ['a threat of a type the book does not have', { threatList: [threat('t1', { type: 'dragon' })] }, 'needs one of the threat types'],
    ['a threat on a tracker the book does not have', { threatList: [threat('t1', { tracker: 'faraway' })] }, 'needs a tracker'],
    ['a threat with a field the rules do not list', { threatList: [threat('t1', { surprise: 1 })] }, 'threat 1'],
    ['a threat name over 200 characters', { threatList: [threat('t1', { name: 'x'.repeat(201) })] }, 'name of up to 200'],
    [
      'a threat description over 4000 characters',
      { threatList: [threat('t1', { description: 'x'.repeat(4001) })] },
      'text that is too long',
    ],
    [
      'a threat with more than 10 portents',
      { threatList: [threat('t1', { portents: Array.from({ length: 11 }, () => ({ text: 'x', done: false })) })] },
      'portents that are a list of up to 10',
    ],
    ['a threat crossed off with something other than true or false', { threatList: [threat('t1', { crossedOff: 'yes' })] }, 'crossed-off'],
    ['a roll with a field the rules do not list', { diceRolls: [{ id: 'r1', characterId: 'c1', createdAt: 1, surprise: 1 }] }, 'roll 1'],
    [
      'a roll with more than 50 dice',
      { diceRolls: [{ id: 'r1', characterId: 'c1', createdAt: 1, dice: Array.from({ length: 51 }, () => 1) }] },
      'a list of up to 50',
    ],
  ])('refuses a backup with %s, naming the piece, instead of failing at restore', async (_label, over, expected) => {
    const check = await readImportFile(JSON.stringify(envelopeFor(gameDoc(over))));
    expect(check.ok).toBe(false);
    if (check.ok) return;
    expect(check.error).toContain("can't be restored");
    expect(check.error).toContain(expected);
  });

  it.each([
    ['no stat, mode, dice, mod or total', { id: 'r1', characterId: 'c1', createdAt: 1 }],
    [
      'dice that are not numbers',
      { id: 'r1', characterId: 'c1', createdAt: 1, stat: 'STR', mode: 'normal', dice: ['a'], mod: 1, total: 8 },
    ],
    [
      'a stat the reader does not know',
      { id: 'r1', characterId: 'c1', createdAt: 1, stat: 'LUCK', mode: 'normal', dice: [1], mod: 1, total: 8 },
    ],
  ])('refuses a backup with a roll the reader would drop (%s), instead of restoring a log with entries missing', async (_label, bad) => {
    const check = await readImportFile(JSON.stringify(envelopeFor(gameDoc({ diceRolls: [roll('r0'), bad] }))));
    expect(check).toEqual({ ok: false, error: expect.stringContaining("1 of its dice rolls can't be read") });
  });

  it('accepts an old backup whose characters have no level or a level that is not a number, which a restore repairs', async () => {
    const characters = [
      { id: 'c1', name: 'Ada', playbook: 'blessed' },
      { id: 'c2', name: 'Bo', playbook: 'fox', level: '2' },
    ];
    expect((await readImportFile(JSON.stringify(envelopeFor(gameDoc({ characters }))))).ok).toBe(true);
  });

  it('accepts a character and a roll with every field the rules allow', async () => {
    const character = { id: 'c1', name: 'Ada', playbook: 'blessed', level: 2, data: { statStr: '+1' } };
    const roll = {
      id: 'r1',
      characterId: 'c1',
      characterName: 'Ada',
      moveName: 'Fight',
      stat: 'STR',
      resource: '+Favor',
      dice: [3, 4],
      dropped: null,
      mod: 1,
      total: 8,
      mode: 'adv',
      burned: true,
      band: null,
      notation: '2d6',
      breakdown: '[3, 4]',
      createdAt: 5,
    };
    expect((await readImportFile(JSON.stringify(envelopeFor(gameDoc({ characters: [character], diceRolls: [roll] }))))).ok).toBe(true);
    expect(Object.keys(roll).sort()).toEqual(Object.keys(rollSchema.shape).sort());
    expect(Object.keys(character).sort()).toEqual(Object.keys(characterSchema.shape).sort());
  });

  it('accepts a threat with every field the rules allow', async () => {
    const full = threat('t1', {
      instinct: 'to befriend spiders',
      description: 'A girl.',
      portents: [{ text: 'Sets up a shrine', done: true }],
      impendingDoom: 'It kills someone',
      stakes: 'Can the link be broken?',
      crossedOff: false,
    });
    expect((await readImportFile(JSON.stringify(envelopeFor(gameDoc({ threatList: [full] }))))).ok).toBe(true);
    expect(Object.keys(full).sort()).toEqual(Object.keys(threatSchema.shape).sort());
  });

  it('leaves out the old `threats` text of a backup from an earlier build, which the rules no longer allow', async () => {
    const check = await readImportFile(JSON.stringify(envelopeFor(gameDoc({ threats: 'The Hag, the Brine' }))));
    expect(check.ok).toBe(true);
    if (check.ok) expect(check.envelope.game).not.toHaveProperty('threats');
  });

  it('allows exactly the fields firestore.rules allows, besides the two a restore sets itself', () => {
    const rules = readFileSync(join(import.meta.dirname, '../../../firestore.rules'), 'utf8');
    const list = /function knownFields\(\) \{\s*return \[([^\]]*)\]/.exec(rules)![1]!;
    const fields = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]!).filter((f) => f !== 'schemaVersion' && f !== 'restoreToken');
    expect(Object.keys(gameSchema.shape).sort()).toEqual([...fields, 'diceRolls', 'threatList'].sort());
  });

  it('defaults missing envelope metadata to empty strings rather than failing', async () => {
    const check = await readImportFile(
      JSON.stringify({
        format: EXPORT_FORMAT,
        version: EXPORT_VERSION,
        game: gameDoc(),
      }),
    );

    expect(check.ok).toBe(true);
    if (!check.ok) return;
    expect(check.envelope.exportedAt).toBe('');
    expect(check.envelope.gameId).toBe('');
    expect(check.envelope.gameName).toBe('');
  });
});
