// Runs firestore.rules in the Firestore emulator: `npm run test:rules` (needs Java 25+).
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let env: RulesTestEnvironment;
const db = () => env.unauthenticatedContext().firestore();
const G = 'games/g1';

// The shape src/lib/game.ts creates.
const game = (over: Record<string, unknown> = {}) => ({ name: '', createdAt: 1, characters: [], schemaVersion: 2, ...over });

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-stonetop', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), G), game({ name: 'Stonetop' })));
});

describe('reading', () => {
  it('lets anyone with the ID read a game', async () => {
    await assertSucceeds(getDoc(doc(db(), G)));
  });
  it('does not let anyone list games, so IDs cannot be enumerated', async () => {
    await assertFails(getDocs(collection(db(), 'games')));
  });
});

describe('creating', () => {
  it('accepts a new game', async () => {
    await assertSucceeds(setDoc(doc(db(), 'games/new'), game()));
  });
  it('lets the first character be saved into a new game', async () => {
    await assertSucceeds(setDoc(doc(db(), 'games/new'), game()));
    await assertSucceeds(setDoc(doc(db(), 'games/new/characters/c1'), { id: 'c1', name: 'Ada', playbook: 'blessed', level: 1, order: 0 }));
  });
  it.each([
    ['a name that is not a string', { name: 7 }],
    ['a createdAt that is not a number', { createdAt: 'now' }],
    ['characters that are not a list', { characters: {} }],
    ['characters already in the list', { characters: [{ id: 'c1', name: 'x', playbook: 'blessed' }] }],
    ['a diceRolls list', { diceRolls: [] }],
    ['a key the app does not write', { steadingg: { name: 'Stonetop' } }],
    ['the old threats text, which no build writes', { threats: '' }],
  ])('rejects %s', async (_label, over) => {
    await assertFails(setDoc(doc(db(), 'games/new'), game(over)));
  });
  it('accepts every field the app writes', async () => {
    await assertSucceeds(
      setDoc(
        doc(db(), 'games/new'),
        game({ content: {}, iWonder: '', steading: { size: 'village' }, notes: {}, notesLocks: {}, restoreToken: 'x' }),
      ),
    );
  });
  it('does not accept a game in the old shape: no schemaVersion, or version 1, 3, "2" or null', async () => {
    const { schemaVersion: _version, ...old } = game();
    await assertFails(setDoc(doc(db(), 'games/old'), old));
    for (const v of [1, 3, '2', null]) await assertFails(setDoc(doc(db(), 'games/old'), game({ schemaVersion: v })));
  });
});

describe('updating', () => {
  it('accepts a change that keeps the game valid', async () => {
    await assertSucceeds(updateDoc(doc(db(), G), { name: 'Renamed', 'steading.size': 'village' }));
  });
  // The rules look at top-level keys only, so a field inside `steading` needs no release of its own.
  it('accepts places and NPC links inside the steading', async () => {
    await assertSucceeds(
      updateDoc(doc(db(), G), {
        'steading.places': [{ id: 'p1', name: 'Old Mill', tags: ['ruin'], notes: '' }],
        'steading.residents': [{ id: 'n1', name: 'Mara', tags: ['smith'], placeId: 'p1' }],
      }),
    );
  });
  it('rejects a change that breaks the shape', async () => {
    await assertFails(updateDoc(doc(db(), G), { name: 7 }));
    await assertFails(updateDoc(doc(db(), G), { characters: [{ id: 'c1', name: 'x', playbook: 'blessed' }] }));
    await assertFails(updateDoc(doc(db(), G), { diceRolls: [{ id: 'r1' }] }));
    await assertFails(updateDoc(doc(db(), G), { schemaVersion: 1 }));
  });
  it('rejects a key the app does not write', async () => {
    await assertFails(updateDoc(doc(db(), G), { surprise: 1 }));
  });
  it('keeps saving a game that carries a field the app does not write, as long as the save does not touch it', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'games/kept'), game({ preserved: 'x' })));
    await assertSucceeds(updateDoc(doc(db(), 'games/kept'), { name: 'Renamed' }));
    await assertFails(updateDoc(doc(db(), 'games/kept'), { preserved: 'y' }));
  });
  it('keeps saving an old game that still holds the threats text', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'games/old-threats'), game({ threats: 'The Hag' })));
    await assertSucceeds(updateDoc(doc(db(), 'games/old-threats'), { name: 'Renamed' }));
  });
  it('rejects writing a whole game over it in the old shape', async () => {
    const { schemaVersion: _version, ...old } = game({ name: 'Overwritten' });
    await assertFails(setDoc(doc(db(), G), old)); // a whole-document restore would drop the version
  });
  it('lets a game saved without a name get one, and nothing else until it has', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'games/nameless'), { createdAt: 1, characters: [], schemaVersion: 2 }),
    );
    await assertFails(updateDoc(doc(db(), 'games/nameless'), { 'steading.size': 'village' }));
    await assertSucceeds(updateDoc(doc(db(), 'games/nameless'), { name: '' }));
    await assertSucceeds(updateDoc(doc(db(), 'games/nameless'), { 'steading.size': 'village' }));
  });
  it('does not touch a game still in the old shape', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'games/old'), { name: 'Old', createdAt: 1, characters: [] }));
    await assertFails(updateDoc(doc(db(), 'games/old'), { name: 'Renamed' }));
  });
});

describe('premium', () => {
  it('a game with supporterUntil can be read, and a save that does not touch it is accepted', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'games/p1'), game({ supporterUntil: 2 })));
    await assertSucceeds(getDoc(doc(db(), 'games/p1')));
    await assertSucceeds(updateDoc(doc(db(), 'games/p1'), { name: 'Renamed' }));
  });
  it('a restore over a premium game is accepted when it keeps supporterUntil, and refused when it drops it', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'games/p1'), game({ supporterUntil: 2 })));
    await assertFails(setDoc(doc(db(), 'games/p1'), game({ name: 'Restored', restoreToken: 't' })));
    await assertSucceeds(setDoc(doc(db(), 'games/p1'), game({ name: 'Restored', restoreToken: 't', supporterUntil: 2 })));
  });
  it('a browser cannot create a game with supporterUntil, add it, or change it', async () => {
    await assertFails(setDoc(doc(db(), 'games/g2'), game({ supporterUntil: 2 })));
    await assertFails(updateDoc(doc(db(), G), { supporterUntil: 2 }));
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'games/p1'), game({ supporterUntil: 2 })));
    await assertFails(updateDoc(doc(db(), 'games/p1'), { supporterUntil: 3 }));
  });
  it('unlocks is closed to browsers', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'unlocks/h1'), { gameId: 'g1' }));
    await assertFails(getDoc(doc(db(), 'unlocks/h1')));
    await assertFails(getDocs(collection(db(), 'unlocks')));
    await assertFails(setDoc(doc(db(), 'unlocks/h2'), { gameId: 'g1' }));
    await assertFails(deleteDoc(doc(db(), 'unlocks/h1')));
  });
});

describe('deleting and other paths', () => {
  it('never deletes a game', async () => {
    await assertFails(deleteDoc(doc(db(), G)));
  });
  it('denies every path outside games', async () => {
    await assertFails(getDoc(doc(db(), 'other/x')));
    await assertFails(setDoc(doc(db(), 'other/x'), { a: 1 }));
    await assertFails(getDoc(doc(db(), `${G}/sub/x`)));
  });
});

describe('characters and rolls subcollections', () => {
  const character = (over: Record<string, unknown> = {}) => ({ id: 'c1', name: 'Ada', playbook: 'blessed', level: 1, order: 0, ...over });
  const roll = (over: Record<string, unknown> = {}) => ({ id: 'r1', characterId: 'c1', createdAt: 1, order: 0, ...over });
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), `${G}/characters/c1`), character());
      await setDoc(doc(ctx.firestore(), `${G}/rolls/r1`), roll());
    });
  });

  it('can be read and listed by anyone with the game ID', async () => {
    await assertSucceeds(getDoc(doc(db(), `${G}/characters/c1`)));
    await assertSucceeds(getDocs(collection(db(), `${G}/characters`)));
    await assertSucceeds(getDocs(collection(db(), `${G}/rolls`)));
  });
  it('can be created, changed and deleted on a version 2 game', async () => {
    await assertSucceeds(setDoc(doc(db(), `${G}/characters/c2`), character({ id: 'c2', order: 1 })));
    await assertSucceeds(updateDoc(doc(db(), `${G}/characters/c1`), { 'data.statStr': '+2' }));
    await assertSucceeds(deleteDoc(doc(db(), `${G}/characters/c2`)));
    await assertSucceeds(setDoc(doc(db(), `${G}/rolls/r2`), roll({ id: 'r2', order: 1 })));
    await assertSucceeds(updateDoc(doc(db(), `${G}/rolls/r1`), { mode: 'adv' }));
    await assertSucceeds(deleteDoc(doc(db(), `${G}/rolls/r2`)));
  });
  it('takes no new character past the limit of a free game, except one that comes back (packages/supporter/seats.ts)', async () => {
    const add = (id: string) => setDoc(doc(db(), `${G}/characters/${id}`), character({ id }));
    const seats = (held: number, over = {}) =>
      env.withSecurityRulesDisabled(async (ctx) => {
        await setDoc(doc(ctx.firestore(), 'seats/g1'), { held, ids: ['c3'] });
        await setDoc(doc(ctx.firestore(), G), game(over));
      });
    await seats(5);
    await assertSucceeds(add('c2'));
    await seats(6);
    await assertFails(add('c4'));
    await assertSucceeds(add('c3')); // Undo
    await assertSucceeds(updateDoc(doc(db(), `${G}/characters/c1`), { level: 2 }));
    await seats(6, { supporterUntil: Date.now() });
    await assertSucceeds(add('c4'));
    await assertFails(setDoc(doc(db(), 'seats/g1'), { held: 0, ids: [] }));
  });
  it.each([
    ['an id that is not the document id', { id: 'other' }],
    ['no name', { name: undefined }],
    ['a name that is not a string', { name: 7 }],
    ['a playbook that is not a string', { playbook: 7 }],
    ['no order', { order: undefined }],
    ['no level', { level: undefined }],
    ['a level that is not a number', { level: '1' }],
    ['a level out of range', { level: 101 }],
    ['a name over 200 characters', { name: 'x'.repeat(201) }],
    ['a playbook over 50 characters', { playbook: 'x'.repeat(51) }],
    ['data that is not a map', { data: 'x' }],
    ['more than 100 sheet fields', { data: Object.fromEntries(Array.from({ length: 101 }, (_, i) => [`f${i}`, i])) }],
    ['a key the app does not write', { surprise: 1 }],
  ])('rejects a character with %s', async (_label, over) => {
    const data = Object.fromEntries(Object.entries(character({ id: 'c9', ...over })).filter(([, v]) => v !== undefined));
    await assertFails(setDoc(doc(db(), `${G}/characters/c9`), data));
  });
  it.each([
    ['an id that is not the document id', { id: 'other' }],
    ['no character id', { characterId: undefined }],
    ['a createdAt that is not a number', { createdAt: 'now' }],
    ['no order', { order: undefined }],
    ['a mode that is not adv, dis or normal', { mode: 'lucky' }],
    ['more than 50 dice', { dice: Array.from({ length: 51 }, () => 1) }],
    ['dice that are not a list', { dice: 'x' }],
    ['a total that is not a number', { total: '8' }],
    ['a move name over 200 characters', { moveName: 'x'.repeat(201) }],
    ['a breakdown over 10000 characters', { breakdown: 'x'.repeat(10001) }],
    ['a burned that is not true or false', { burned: 'yes' }],
    ['a key the app does not write', { surprise: 1 }],
  ])('rejects a roll with %s', async (_label, over) => {
    const data = Object.fromEntries(Object.entries(roll({ id: 'r9', ...over })).filter(([, v]) => v !== undefined));
    await assertFails(setDoc(doc(db(), `${G}/rolls/r9`), data));
  });
  it('accepts the longest working the dice roller can produce', async () => {
    await assertSucceeds(setDoc(doc(db(), `${G}/rolls/r6`), roll({ id: 'r6', notation: 'x'.repeat(500), breakdown: 'x'.repeat(4000) })));
  });
  it('accepts every field the app writes on a character and a roll, including null where the app writes null', async () => {
    await assertSucceeds(setDoc(doc(db(), `${G}/characters/c5`), character({ id: 'c5', data: { statStr: '+1' } })));
    await assertSucceeds(
      setDoc(
        doc(db(), `${G}/rolls/r5`),
        roll({
          id: 'r5',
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
        }),
      ),
    );
  });
  it('keeps saving a character or roll that carries a field the app does not write, as long as the save does not touch it', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), `${G}/characters/kept`), character({ id: 'kept', preserved: 'x' }));
      await setDoc(doc(ctx.firestore(), `${G}/rolls/kept`), roll({ id: 'kept', preserved: 'x' }));
    });
    await assertSucceeds(updateDoc(doc(db(), `${G}/characters/kept`), { 'data.statStr': '+2' }));
    await assertSucceeds(updateDoc(doc(db(), `${G}/rolls/kept`), { mode: 'adv' }));
    await assertFails(updateDoc(doc(db(), `${G}/characters/kept`), { preserved: 'y' }));
    await assertFails(updateDoc(doc(db(), `${G}/rolls/kept`), { preserved: 'y' }));
  });
  it('is not writable on a game still in the old shape, so a game cannot end up with both shapes', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'games/old'), { name: 'Old', createdAt: 1, characters: [] }));
    await assertFails(setDoc(doc(db(), 'games/old/characters/c1'), character()));
    await assertFails(setDoc(doc(db(), 'games/old/rolls/r1'), roll()));
  });
  it('is not writable on a game that does not exist', async () => {
    await assertFails(setDoc(doc(db(), 'games/ghost/characters/c1'), character()));
  });
  it('keeps every other subcollection denied', async () => {
    await assertFails(setDoc(doc(db(), `${G}/secrets/x`), { a: 1 }));
    await assertFails(getDoc(doc(db(), `${G}/secrets/x`)));
  });
});

describe('threats subcollection', () => {
  const threat = (over: Record<string, unknown> = {}) => ({
    id: 't1',
    name: 'Nia',
    type: 'wildcard',
    tracker: 'homefront',
    order: 0,
    ...over,
  });
  beforeEach(() => env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), `${G}/threats/t1`), threat())));

  it('can be read and listed by anyone with the game ID', async () => {
    await assertSucceeds(getDoc(doc(db(), `${G}/threats/t1`)));
    await assertSucceeds(getDocs(collection(db(), `${G}/threats`)));
  });
  it('can be created, changed and deleted on a version 2 game', async () => {
    await assertSucceeds(setDoc(doc(db(), `${G}/threats/t2`), threat({ id: 't2', order: 1 })));
    await assertSucceeds(updateDoc(doc(db(), `${G}/threats/t1`), { tracker: 'nearby', crossedOff: true }));
    await assertSucceeds(deleteDoc(doc(db(), `${G}/threats/t2`)));
  });
  it('accepts every field the app writes, with the types and trackers of the book (Book 1, pp. 277, 280, 282)', async () => {
    const types = ['affliction', 'beast', 'institution', 'macguffin', 'magical-entity', 'rabble', 'villain', 'wildcard'];
    for (const [i, type] of types.entries()) {
      await assertSucceeds(setDoc(doc(db(), `${G}/threats/type${i}`), threat({ id: `type${i}`, type })));
    }
    for (const tracker of ['homefront', 'nearby', 'distant']) {
      await assertSucceeds(setDoc(doc(db(), `${G}/threats/in-${tracker}`), threat({ id: `in-${tracker}`, tracker })));
    }
    await assertSucceeds(
      setDoc(
        doc(db(), `${G}/threats/full`),
        threat({
          id: 'full',
          instinct: 'to befriend spiders',
          description: 'Young girl, spider-touched after her ordeal.',
          portents: [{ text: 'Sets up a spider shrine', done: true }],
          impendingDoom: 'It kills someone',
          stakes: 'How will the town react to her?',
          crossedOff: false,
        }),
      ),
    );
  });
  it.each([
    ['an id that is not the document id', { id: 'other' }],
    ['no name', { name: undefined }],
    ['a name that is not a string', { name: 7 }],
    ['a name over 200 characters', { name: 'x'.repeat(201) }],
    ['no type', { type: undefined }],
    ['a type that is not in the book', { type: 'dragon' }],
    ['no tracker', { tracker: undefined }],
    ['a tracker that is not in the book', { tracker: 'faraway' }],
    ['no order', { order: undefined }],
    ['an order that is not a number', { order: '0' }],
    ['an instinct over 200 characters', { instinct: 'x'.repeat(201) }],
    ['a description over 4000 characters', { description: 'x'.repeat(4001) }],
    ['an impending doom over 500 characters', { impendingDoom: 'x'.repeat(501) }],
    ['stakes over 2000 characters', { stakes: 'x'.repeat(2001) }],
    ['portents that are not a list', { portents: 'x' }],
    ['more than 10 portents', { portents: Array.from({ length: 11 }, () => ({ text: 'x', done: false })) }],
    ['a crossedOff that is not true or false', { crossedOff: 'yes' }],
    ['a key the app does not write', { surprise: 1 }],
  ])('rejects a threat with %s', async (_label, over) => {
    const data = Object.fromEntries(Object.entries(threat({ id: 't9', ...over })).filter(([, v]) => v !== undefined));
    await assertFails(setDoc(doc(db(), `${G}/threats/t9`), data));
  });
  it.each([
    ['a tracker that is not in the book', { tracker: 'faraway' }],
    ['a type that is not in the book', { type: 'dragon' }],
    ['a name over 200 characters', { name: 'x'.repeat(201) }],
    ['more than 10 portents', { portents: Array.from({ length: 11 }, () => ({ text: 'x', done: false })) }],
  ])('rejects a change to a stored threat that gives it %s', async (_label, change) => {
    await assertFails(updateDoc(doc(db(), `${G}/threats/t1`), change));
  });
  it('accepts the longest text of each field', async () => {
    await assertSucceeds(
      setDoc(
        doc(db(), `${G}/threats/long`),
        threat({
          id: 'long',
          name: 'x'.repeat(200),
          instinct: 'x'.repeat(200),
          description: 'x'.repeat(4000),
          impendingDoom: 'x'.repeat(500),
          stakes: 'x'.repeat(2000),
          portents: Array.from({ length: 10 }, () => ({ text: 'x', done: false })),
        }),
      ),
    );
  });
  it('keeps saving a threat that carries a field the app does not write, as long as the save does not touch it', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), `${G}/threats/kept`), threat({ id: 'kept', preserved: 'x' })));
    await assertSucceeds(updateDoc(doc(db(), `${G}/threats/kept`), { tracker: 'distant' }));
    await assertFails(updateDoc(doc(db(), `${G}/threats/kept`), { preserved: 'y' }));
  });
  it('is not writable on a game still in the old shape, or on a game that does not exist', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'games/old'), { name: 'Old', createdAt: 1, characters: [] }));
    await assertFails(setDoc(doc(db(), 'games/old/threats/t1'), threat()));
    await assertFails(setDoc(doc(db(), 'games/ghost/threats/t1'), threat()));
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'games/old/threats/t1'), threat()));
    await assertFails(deleteDoc(doc(db(), 'games/old/threats/t1')));
  });
});

describe('a locked game', () => {
  const L = 'games/locked';
  const as = (uid: string) => env.authenticatedContext(uid).firestore();
  const character = (id: string) => ({ id, name: 'Ada', playbook: 'blessed', level: 1, order: 0 });
  const roll = (id: string) => ({ id, characterId: 'c1', createdAt: 1, order: 0 });
  const threat = (id: string) => ({ id, name: 'Wolves', type: 'beast', tracker: 'nearby', order: 0 });
  beforeEach(() =>
    env.withSecurityRulesDisabled(async (ctx) => {
      const d = ctx.firestore();
      await setDoc(doc(d, L), game({ supporterUntil: 2, locked: true }));
      await setDoc(doc(d, `${L}/characters/c1`), character('c1'));
      await setDoc(doc(d, `${L}/rolls/r1`), roll('r1'));
      await setDoc(doc(d, `${L}/threats/t1`), threat('t1'));
      await setDoc(doc(d, `${L}/members/m1`), { at: 1 });
      await setDoc(doc(d, 'locks/locked'), { salt: 's', hash: 'h' });
    }),
  );

  it('shows nothing to a stranger, signed in or not', async () => {
    for (const d of [db(), as('stranger')]) {
      await assertFails(getDoc(doc(d, L)));
      for (const sub of ['characters', 'rolls', 'threats']) await assertFails(getDocs(collection(d, `${L}/${sub}`)));
    }
  });
  it('takes no writes from a stranger', async () => {
    const d = as('stranger');
    await assertFails(updateDoc(doc(d, L), { name: 'Taken' }));
    await assertFails(setDoc(doc(d, `${L}/characters/c2`), character('c2')));
    await assertFails(deleteDoc(doc(d, `${L}/characters/c1`)));
    await assertFails(setDoc(doc(d, `${L}/rolls/r2`), roll('r2')));
    await assertFails(setDoc(doc(d, `${L}/threats/t2`), threat('t2')));
  });
  it('lets a member read and write as in any game', async () => {
    const d = as('m1');
    await assertSucceeds(getDoc(doc(d, L)));
    for (const sub of ['characters', 'rolls', 'threats']) await assertSucceeds(getDocs(collection(d, `${L}/${sub}`)));
    await assertSucceeds(updateDoc(doc(d, L), { name: 'Ours' }));
    await assertSucceeds(setDoc(doc(d, `${L}/characters/c2`), character('c2')));
    await assertSucceeds(setDoc(doc(d, `${L}/rolls/r2`), roll('r2')));
    await assertSucceeds(setDoc(doc(d, `${L}/threats/t2`), threat('t2')));
    await assertSucceeds(deleteDoc(doc(d, `${L}/characters/c1`)));
  });
  it('keeps its members and its password closed to every browser', async () => {
    const d = as('m1');
    await assertFails(getDoc(doc(d, `${L}/members/m1`)));
    await assertFails(setDoc(doc(d, `${L}/members/m2`), { at: 1 }));
    await assertFails(setDoc(doc(as('stranger'), `${L}/members/stranger`), { at: 1 }));
    await assertFails(getDoc(doc(d, 'locks/locked')));
    await assertFails(setDoc(doc(d, 'locks/locked'), { salt: 's', hash: 'x' }));
  });
  it('cannot be locked or unlocked by a browser', async () => {
    await assertFails(setDoc(doc(db(), 'games/g5'), game({ locked: true })));
    await assertFails(updateDoc(doc(as('m1'), L), { locked: false }));
    await assertFails(updateDoc(doc(db(), G), { locked: true }));
  });
  it('still says a missing game is missing', async () => {
    await assertSucceeds(getDoc(doc(db(), 'games/nothing-here')));
  });
});
