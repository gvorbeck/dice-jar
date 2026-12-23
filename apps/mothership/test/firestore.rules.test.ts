// Runs firestore.rules in the Firestore emulator: `npm run test:rules` (needs Java 21+).
// Documents are built with the app's own model code, so a schema change that the rules would reject fails here.
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { newCharacter, summary, type Character } from '../src/model/character';
import { newShip, summary as shipSummary, type Ship } from '../src/model/ship';

let env: RulesTestEnvironment;
const db = () => env.unauthenticatedContext().firestore();
const G = 'games/g1';

const character = (over: Partial<Character> = {}) => {
  const c = { ...newCharacter(), name: 'Okafor', className: 'marine' as const, health: 14, healthMax: 18, ...over };
  return { ...summary(c), character: c, createdAt: 1, updatedAt: 1 };
};
const ship = (over: Partial<Ship> = {}) => {
  const s = {
    ...newShip(),
    name: 'USCSS Falstaff',
    type: 'Freighter',
    jump: 1,
    shipClass: 2,
    thrusters: 25,
    battleBase: 20,
    systems: 20,
    ...over,
  };
  return { ...shipSummary(s), ship: s, createdAt: 1, updatedAt: 1 };
};
const roll = (over: Record<string, unknown> = {}) => ({
  characterId: 'c1',
  characterName: 'Okafor',
  label: 'FEAR SAVE',
  detail: 'FEAR SAVE 71 VS 45. FAILURE. STRESS +1.',
  total: 71,
  createdAt: serverTimestamp(),
  ...over,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-mothership', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  // Seed with rules off.
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, G), { createdAt: 1, schemaVersion: 1 });
    await setDoc(doc(d, `${G}/characters/c1`), character());
    await setDoc(doc(d, `${G}/ships/s1`), ship());
    await setDoc(doc(d, `${G}/rolls/r1`), roll());
  });
});

describe('games', () => {
  it('can be read by ID but not listed', async () => {
    await assertSucceeds(getDoc(doc(db(), G)));
    await assertFails(getDocs(collection(db(), 'games')));
  });
  it('can be created with only createdAt and schemaVersion', async () => {
    await assertSucceeds(setDoc(doc(db(), 'games/g2'), { createdAt: 1, schemaVersion: 1 }));
    await assertFails(setDoc(doc(db(), 'games/g3'), { createdAt: 1, schemaVersion: 1, admin: true }));
    await assertFails(setDoc(doc(db(), 'games/g4'), { createdAt: '1', schemaVersion: 1 }));
  });
  it('are immutable', async () => {
    await assertFails(updateDoc(doc(db(), G), { schemaVersion: 2 }));
    await assertFails(deleteDoc(doc(db(), G)));
  });
});

// Only the Functions (Admin SDK, which skips these rules) may turn premium on or off, or see which code unlocks which game (issue #135).
describe('premium', () => {
  it('a game with supporterUntil can be read', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), 'games/p1'), { createdAt: 1, schemaVersion: 1, supporterUntil: 2 }),
    );
    await assertSucceeds(getDoc(doc(db(), 'games/p1')));
  });
  it('a browser cannot create a game with supporterUntil or add it later', async () => {
    await assertFails(setDoc(doc(db(), 'games/g2'), { createdAt: 1, schemaVersion: 1, supporterUntil: 2 }));
    await assertFails(updateDoc(doc(db(), G), { supporterUntil: 2 }));
  });
  it('unlocks is closed to browsers', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'unlocks/h1'), { gameId: 'g1' }));
    await assertFails(getDoc(doc(db(), 'unlocks/h1')));
    await assertFails(getDocs(collection(db(), 'unlocks')));
    await assertFails(setDoc(doc(db(), 'unlocks/h2'), { gameId: 'g1' }));
    await assertFails(deleteDoc(doc(db(), 'unlocks/h1')));
  });
});

describe('characters', () => {
  const ref = (id = 'c2') => doc(db(), `${G}/characters/${id}`);
  it('a new character from the app is accepted', async () => {
    await assertSucceeds(setDoc(ref(), character()));
    await assertSucceeds(setDoc(ref('c3'), { ...summary(newCharacter()), character: newCharacter(), createdAt: 1, updatedAt: 1 }));
  });
  it('can be read, listed within a game, and deleted', async () => {
    await assertSucceeds(getDoc(ref('c1')));
    await assertSucceeds(getDocs(collection(db(), `${G}/characters`)));
    await assertSucceeds(deleteDoc(ref('c1')));
  });
  it('an update like the sheet autosave is accepted', async () => {
    await assertSucceeds(updateDoc(ref('c1'), { 'character.health': 3, health: 3, updatedAt: 2 }));
    await assertSucceeds(updateDoc(ref('c1'), { 'character.skills': ['Firearms'], updatedAt: 3 }));
  });
  it('rejects unknown fields and wrong types', async () => {
    await assertFails(setDoc(ref(), { ...character(), isAdmin: true }));
    await assertFails(setDoc(ref(), { ...character(), name: 5 }));
    const { createdAt: _, ...noCreatedAt } = character();
    await assertFails(setDoc(ref(), noCreatedAt));
    await assertFails(setDoc(ref(), { ...character(), updatedAt: 'now' }));
    await assertFails(setDoc(ref(), { ...character(), character: 'x' }));
  });
  it('rejects oversized strings', async () => {
    await assertFails(setDoc(ref(), character({ name: 'x'.repeat(101) })));
    await assertFails(updateDoc(ref('c1'), { 'character.notes': 'x'.repeat(4001) }));
    await assertFails(updateDoc(ref('c1'), { 'character.conditions': 'x'.repeat(4001) }));
  });
  it('accepts strings at the limit', async () => {
    await assertSucceeds(setDoc(ref(), character({ name: 'x'.repeat(100) })));
    await assertSucceeds(updateDoc(ref('c1'), { 'character.notes': 'x'.repeat(4000) }));
  });
  it('rejects out-of-range numbers', async () => {
    for (const s of ['strength', 'speed', 'intellect', 'combat']) {
      await assertFails(updateDoc(ref('c1'), { [`character.stats.${s}`]: 100 }));
      await assertFails(updateDoc(ref('c1'), { [`character.stats.${s}`]: -1 }));
      await assertFails(updateDoc(ref('c1'), { [`character.stats.${s}`]: 1.5 }));
    }
    for (const s of ['sanity', 'fear', 'body']) await assertFails(updateDoc(ref('c1'), { [`character.saves.${s}`]: 100 }));
    await assertFails(updateDoc(ref('c1'), { 'character.stress': 21 }));
    await assertFails(updateDoc(ref('c1'), { 'character.health': 1000 }));
    await assertFails(updateDoc(ref('c1'), { 'character.loadout': 10 }));
    await assertFails(updateDoc(ref('c1'), { 'character.trinket': -2 }));
    await assertFails(updateDoc(ref('c1'), { 'character.credits': 10_000_000 }));
    await assertFails(updateDoc(ref('c1'), { 'character.className': 'pilot' }));
    await assertFails(updateDoc(ref('c1'), { 'character.pick': 'luck' }));
    await assertFails(updateDoc(ref('c1'), { stress: 21 }));
    await assertFails(updateDoc(ref('c1'), { woundsMax: 10 }));
  });
  it('accepts numbers at the edges', async () => {
    await assertSucceeds(
      updateDoc(ref('c1'), { 'character.stress': 20, 'character.loadout': -1, 'character.credits': 9_999_999, stress: 20 }),
    );
  });
  it('rejects stuffed maps and lists', async () => {
    const stuffed = Object.fromEntries(Array.from({ length: 31 }, (_, i) => [`k${i}`, i]));
    await assertFails(setDoc(ref(), { ...character(), character: { ...newCharacter(), ...stuffed } }));
    await assertFails(updateDoc(ref('c1'), { 'character.skills': Array(21).fill('Zoology') }));
    await assertFails(updateDoc(ref('c1'), { 'character.stats': { strength: 30, speed: 30, intellect: 30, combat: 30, luck: 3 } }));
  });
});

describe('ships', () => {
  const ref = (id = 's2') => doc(db(), `${G}/ships/${id}`);
  it('a new ship from the app is accepted', async () => {
    await assertSucceeds(setDoc(ref(), ship()));
    await assertSucceeds(setDoc(ref('s3'), { ...shipSummary(newShip()), ship: newShip(), createdAt: 1, updatedAt: 1 }));
  });
  it('can be read, listed within a game, and deleted', async () => {
    await assertSucceeds(getDoc(ref('s1')));
    await assertSucceeds(getDocs(collection(db(), `${G}/ships`)));
    await assertSucceeds(deleteDoc(ref('s1')));
  });
  it('an update like the manifest autosave is accepted', async () => {
    await assertSucceeds(updateDoc(ref('s1'), { 'ship.megadamage': 3, megadamage: 3, updatedAt: 2 }));
    await assertSucceeds(updateDoc(ref('s1'), { 'ship.weapons': ['Autocannon', 'Autocannon'], 'ship.mdmgBase': '1d10', updatedAt: 3 }));
  });
  it('rejects unknown fields and wrong types', async () => {
    await assertFails(setDoc(ref(), { ...ship(), isAdmin: true }));
    await assertFails(setDoc(ref(), { ...ship(), name: 5 }));
    const { createdAt: _, ...noCreatedAt } = ship();
    await assertFails(setDoc(ref(), noCreatedAt));
    await assertFails(setDoc(ref(), { ...ship(), ship: 'x' }));
    await assertFails(updateDoc(ref('s1'), { 'ship.transponder': 'on' }));
    await assertFails(updateDoc(ref('s1'), { 'ship.mdmgBase': '2d10' }));
    await assertFails(updateDoc(ref('s1'), { 'ship.luck': 1 }));
  });
  it('rejects oversized strings and lists', async () => {
    await assertFails(setDoc(ref(), ship({ name: 'x'.repeat(101) })));
    await assertFails(updateDoc(ref('s1'), { 'ship.notes': 'x'.repeat(4001) }));
    for (const list of ['weapons', 'upgrades', 'craft', 'cargo', 'repairsMinor', 'repairsMajor'])
      await assertFails(updateDoc(ref('s1'), { [`ship.${list}`]: Array(31).fill('x') }));
  });
  it('accepts strings and lists at the limit', async () => {
    await assertSucceeds(setDoc(ref(), ship({ name: 'x'.repeat(100), notes: 'x'.repeat(4000), cargo: Array(30).fill('x') })));
  });
  it('rejects out-of-range numbers', async () => {
    await assertFails(updateDoc(ref('s1'), { 'ship.megadamage': 10 }));
    await assertFails(updateDoc(ref('s1'), { megadamage: 10 }));
    await assertFails(updateDoc(ref('s1'), { 'ship.hull': 10 }));
    await assertFails(updateDoc(ref('s1'), { 'ship.thrusters': 100 }));
    await assertFails(updateDoc(ref('s1'), { 'ship.systems': 1.5 }));
    await assertFails(updateDoc(ref('s1'), { 'ship.fuel': -1 }));
    await assertFails(updateDoc(ref('s1'), { 'ship.oxygen': -2 }));
    await assertFails(updateDoc(ref('s1'), { 'ship.crewMax': 10_000 }));
    await assertFails(updateDoc(ref('s1'), { shipClass: 10 }));
  });
  it('accepts numbers at the edges', async () => {
    await assertSucceeds(
      setDoc(ref(), ship({ megadamage: 9, hull: 9, oxygen: 99_999, crewMax: 9999, cryopods: 9999, fuelMax: 999, jump: 9, shipClass: 9 })),
    );
    await assertSucceeds(setDoc(ref('s3'), ship({ oxygen: -1 })));
  });
});

describe('rolls', () => {
  const add = (over: Record<string, unknown> = {}) => addDoc(collection(db(), `${G}/rolls`), roll(over));
  it('a valid roll is accepted and readable', async () => {
    await assertSucceeds(add());
    await assertSucceeds(getDocs(collection(db(), `${G}/rolls`)));
  });
  it('are append-only', async () => {
    await assertFails(updateDoc(doc(db(), `${G}/rolls/r1`), { total: 1 }));
    await assertFails(deleteDoc(doc(db(), `${G}/rolls/r1`)));
  });
  it('rejects malformed entries', async () => {
    await assertFails(add({ characterId: '' }));
    await assertFails(add({ label: '' }));
    await assertFails(add({ label: 'x'.repeat(121) }));
    await assertFails(add({ detail: 'x'.repeat(1001) }));
    await assertFails(add({ total: 10_000_000 }));
    await assertFails(add({ total: 1.5 }));
    await assertFails(add({ extra: 1 }));
  });
  it('accepts the edges', async () => {
    await assertSucceeds(add({ label: 'x'.repeat(120), detail: 'x'.repeat(1000), total: -9_999_999 }));
    await assertSucceeds(add({ total: 9_999_999 }));
  });
  it('take the server clock, not a made-up time', async () => {
    await assertFails(add({ createdAt: Timestamp.fromMillis(1) }));
    await assertFails(add({ createdAt: 1 }));
  });
});

describe('a locked game', () => {
  const L = 'games/locked';
  const as = (uid: string) => env.authenticatedContext(uid).firestore();
  beforeEach(() =>
    env.withSecurityRulesDisabled(async (ctx) => {
      const d = ctx.firestore();
      await setDoc(doc(d, L), { createdAt: 1, schemaVersion: 1, supporterUntil: 2, locked: true });
      await setDoc(doc(d, `${L}/characters/c1`), character());
      await setDoc(doc(d, `${L}/rolls/r1`), roll());
      await setDoc(doc(d, `${L}/ships/s1`), ship());
      await setDoc(doc(d, `${L}/members/m1`), { at: 1 });
      await setDoc(doc(d, 'locks/locked'), { salt: 's', hash: 'h' });
    }),
  );

  it('shows nothing to a stranger, signed in or not', async () => {
    for (const d of [db(), as('stranger')]) {
      await assertFails(getDoc(doc(d, L)));
      await assertFails(getDoc(doc(d, `${L}/characters/c1`)));
      await assertFails(getDocs(collection(d, `${L}/characters`)));
      await assertFails(getDocs(collection(d, `${L}/rolls`)));
      await assertFails(getDocs(collection(d, `${L}/ships`)));
    }
  });
  it('takes no writes from a stranger', async () => {
    const d = as('stranger');
    await assertFails(setDoc(doc(d, `${L}/characters/c2`), character()));
    await assertFails(setDoc(doc(d, `${L}/characters/c1`), character({ name: 'Mal' })));
    await assertFails(deleteDoc(doc(d, `${L}/characters/c1`)));
    await assertFails(addDoc(collection(d, `${L}/rolls`), roll()));
    await assertFails(setDoc(doc(d, `${L}/ships/s2`), ship()));
    await assertFails(deleteDoc(doc(d, `${L}/ships/s1`)));
  });
  it('lets a member read and write as in any game', async () => {
    const d = as('m1');
    await assertSucceeds(getDoc(doc(d, L)));
    await assertSucceeds(getDocs(collection(d, `${L}/characters`)));
    await assertSucceeds(getDocs(collection(d, `${L}/rolls`)));
    await assertSucceeds(setDoc(doc(d, `${L}/characters/c2`), character()));
    await assertSucceeds(addDoc(collection(d, `${L}/rolls`), roll()));
    await assertSucceeds(getDocs(collection(d, `${L}/ships`)));
    await assertSucceeds(setDoc(doc(d, `${L}/ships/s2`), ship()));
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
    await assertFails(setDoc(doc(db(), 'games/g5'), { createdAt: 1, schemaVersion: 1, locked: true }));
    await assertFails(updateDoc(doc(as('m1'), L), { locked: false }));
  });
  it('still says a missing game is missing', async () => {
    await assertSucceeds(getDoc(doc(db(), 'games/nothing-here')));
  });
});

describe('a game that does not exist', () => {
  it('takes no documents, so nobody can fill the database under made-up IDs', async () => {
    await assertFails(setDoc(doc(db(), 'games/ghost/characters/c1'), character()));
    await assertFails(setDoc(doc(db(), 'games/ghost/ships/s1'), ship()));
    await assertFails(setDoc(doc(db(), 'games/ghost/rolls/r1'), roll()));
  });
});
