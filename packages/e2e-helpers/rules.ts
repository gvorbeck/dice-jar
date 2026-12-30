import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

type Data = Record<string, unknown>;
/** An update of the stored document. A key can have dots, as in `character.hp`. */
type Patch = Data;

interface RecordCase {
  /** The collection in the game: `characters`. */
  collection: string;
  /** The key of the record in its document: `character`. */
  field: string;
  /** One complete document, as the live app stores it. Written by hand, so a change of the model cannot change it. */
  stored: Data;
  /** The document that the app writes for a new record, from the code of its model. */
  fresh: Data;
  /** Updates of `stored` that the rules take: what the app writes, and the limits. */
  accepts: Patch[];
  /** Updates of `stored` that the rules refuse: just past the limits. */
  rejects: Patch[];
}

const isMap = (v: unknown): v is Data => typeof v === 'object' && v !== null && !Array.isArray(v);
/** The path of each field, and of each field in a map. */
const pathsOf = (data: Data, at = ''): string[] =>
  Object.entries(data).flatMap(([key, v]) => [at + key, ...(isMap(v) ? pathsOf(v, `${at}${key}.`) : [])]);
const valueAt = (data: Data, path: string) => path.split('.').reduce<unknown>((v, key) => (v as Data)[key], data);
const without = (data: Data, path: string): Data => {
  const copy = structuredClone(data);
  const keys = path.split('.');
  const last = keys.pop()!;
  delete (keys.length ? (valueAt(copy, keys.join('.')) as Data) : copy)[last];
  return copy;
};

const ROLL = { characterId: 'c1', characterName: 'Karg', label: 'Test (STR)', detail: 'd20 12 + 1 = 13: failure', total: 13 };
const roll = (over: Data = {}) => ({ ...ROLL, createdAt: serverTimestamp(), ...over });

/**
 * Runs the firestore.rules of the app in the emulator. All that the games share is here: games, premium, locks and rolls.
 * An app gives its records.
 */
export const rulesSuite = ({ project, records }: { project: string; records: RecordCase[] }) => {
  let env: RulesTestEnvironment;
  const db = () => env.unauthenticatedContext().firestore();
  const as = (uid: string) => env.authenticatedContext(uid).firestore();
  const seed = (docs: Record<string, Data>) =>
    env.withSecurityRulesDisabled(async (ctx) => {
      for (const [path, data] of Object.entries(docs)) await setDoc(doc(ctx.firestore(), path), data);
    });
  /** A game with one of each document. */
  const game = (id: string, over: Data = {}) => ({
    [`games/${id}`]: { createdAt: 1, schemaVersion: 1, ...over },
    [`games/${id}/rolls/r1`]: roll(),
    ...Object.fromEntries(records.map((r) => [`games/${id}/${r.collection}/a`, r.stored])),
  });
  const G = 'games/g1';

  beforeAll(async () => {
    env = await initializeTestEnvironment({ projectId: project, firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
  });
  afterAll(() => env.cleanup());
  beforeEach(async () => {
    await env.clearFirestore();
    await seed(game('g1'));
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
      await seed({ 'games/p1': { createdAt: 1, schemaVersion: 1, supporterUntil: 2 } });
      await assertSucceeds(getDoc(doc(db(), 'games/p1')));
    });
    it('a browser cannot create a game with supporterUntil or add it later', async () => {
      await assertFails(setDoc(doc(db(), 'games/g2'), { createdAt: 1, schemaVersion: 1, supporterUntil: 2 }));
      await assertFails(updateDoc(doc(db(), G), { supporterUntil: 2 }));
    });
    // `users` is the old accounts app of Glyph Quest. The rest are of the premium Functions and the Discord bot.
    it.each(['unlocks/h1', 'gameSecrets/g1', 'discordGuilds/1', 'discordClaims/g1_1', 'users/u1/characters/c1'])(
      '%s is closed to browsers',
      async (path) => {
        await seed({ [path]: { gameId: 'g1' } });
        await assertFails(getDoc(doc(db(), path)));
        await assertFails(getDocs(collection(db(), path.slice(0, path.lastIndexOf('/')))));
        await assertFails(setDoc(doc(db(), `${path}2`), { gameId: 'g1' }));
        await assertFails(setDoc(doc(db(), path), { gameId: 'g2' }));
        await assertFails(deleteDoc(doc(db(), path)));
      },
    );
  });

  describe.each(records)('$collection', ({ collection: name, field, stored, fresh, accepts, rejects }) => {
    const ref = (id = 'b') => doc(db(), `${G}/${name}/${id}`);
    it('takes a stored document and a new one of the app', async () => {
      await assertSucceeds(setDoc(ref(), stored));
      await assertSucceeds(setDoc(ref('c'), fresh));
    });
    it('can be read, listed within a game, and deleted', async () => {
      await assertSucceeds(getDoc(ref('a')));
      await assertSucceeds(getDocs(collection(db(), `${G}/${name}`)));
      await assertSucceeds(deleteDoc(ref('a')));
    });
    it('refuses an unknown document key, and too many keys in the record', async () => {
      await assertFails(setDoc(ref(), { ...stored, isAdmin: true }));
      const stuffed = Object.fromEntries(Array.from({ length: 31 }, (_, i) => [`k${i}`, i]));
      await assertFails(setDoc(ref(), { ...stored, [field]: { ...(stored[field] as Data), ...stuffed } }));
    });
    it.each(pathsOf(stored))('refuses a wrong type or no value in %s', async (path) => {
      const wrong = typeof valueAt(stored, path) === 'string' ? 5 : 'x';
      await assertFails(updateDoc(ref('a'), { [path]: wrong }));
      await assertFails(setDoc(ref(), without(stored, path)));
    });
    const title = (patch: Patch) => JSON.stringify(patch).slice(0, 80);
    it.each(accepts.map((patch) => [title(patch), patch] as const))('takes %s', async (_, patch) => {
      await assertSucceeds(updateDoc(ref('a'), patch));
    });
    it.each(rejects.map((patch) => [title(patch), patch] as const))('refuses %s', async (_, patch) => {
      await assertFails(updateDoc(ref('a'), patch));
    });
  });

  // The first record is the one that the limit counts. Only a Function writes the count (packages/supporter/seats.ts).
  describe('the limit of a free game', () => {
    const [first, ...others] = records as [RecordCase, ...RecordCase[]];
    const add = (id: string, name = first.collection, stored = first.stored) => setDoc(doc(db(), `${G}/${name}/${id}`), stored);
    const DAY = 86_400_000;

    it('has no limit before the first count, and takes one more than the limit, because the count comes late', async () => {
      await assertSucceeds(add('b'));
      await seed({ 'seats/g1': { held: 5, ids: [] } });
      await assertSucceeds(add('c'));
    });
    it('takes no new character past the limit, but saves and deletes the ones it has', async () => {
      await seed({ 'seats/g1': { held: 6, ids: ['a'] } });
      await assertFails(add('b'));
      await assertSucceeds(updateDoc(doc(db(), `${G}/${first.collection}/a`), { updatedAt: 2 }));
      await assertSucceeds(deleteDoc(doc(db(), `${G}/${first.collection}/a`)));
      await assertSucceeds(add('a')); // Undo
      for (const r of others) await assertSucceeds(add('b', r.collection, r.stored));
    });
    it('has no limit with premium, also some days after its date', async () => {
      await seed({ 'seats/g1': { held: 6, ids: [] }, ...game('g1', { supporterUntil: Date.now() - DAY }) });
      await assertSucceeds(add('b'));
      await seed(game('g1', { supporterUntil: Date.now() - 8 * DAY }));
      await assertFails(add('c'));
    });
    it('is closed to every browser', async () => {
      await assertFails(getDoc(doc(db(), 'seats/g1')));
      await assertFails(setDoc(doc(db(), 'seats/g1'), { held: 0, ids: [] }));
    });
  });

  describe('rolls', () => {
    const add = (over?: Data) => addDoc(collection(db(), `${G}/rolls`), roll(over));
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
      await assertFails(add({ characterId: 'x'.repeat(41) }));
      await assertFails(add({ characterName: 'x'.repeat(101) }));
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
    beforeEach(() =>
      seed({
        ...game('locked', { supporterUntil: 2, locked: true }),
        [`${L}/members/m1`]: { at: 1 },
        'locks/locked': { salt: 's', hash: 'h' },
      }),
    );

    it('shows nothing to a stranger, signed in or not', async () => {
      for (const d of [db(), as('stranger')]) {
        await assertFails(getDoc(doc(d, L)));
        await assertFails(getDocs(collection(d, `${L}/rolls`)));
        for (const r of records) {
          await assertFails(getDoc(doc(d, `${L}/${r.collection}/a`)));
          await assertFails(getDocs(collection(d, `${L}/${r.collection}`)));
        }
      }
    });
    it('takes no writes from a stranger', async () => {
      const d = as('stranger');
      await assertFails(addDoc(collection(d, `${L}/rolls`), roll()));
      for (const r of records) {
        await assertFails(setDoc(doc(d, `${L}/${r.collection}/b`), r.stored));
        await assertFails(setDoc(doc(d, `${L}/${r.collection}/a`), r.fresh));
        await assertFails(deleteDoc(doc(d, `${L}/${r.collection}/a`)));
      }
    });
    it('lets a member read and write as in any game', async () => {
      const d = as('m1');
      await assertSucceeds(getDoc(doc(d, L)));
      await assertSucceeds(getDocs(collection(d, `${L}/rolls`)));
      await assertSucceeds(addDoc(collection(d, `${L}/rolls`), roll()));
      for (const r of records) {
        await assertSucceeds(getDocs(collection(d, `${L}/${r.collection}`)));
        await assertSucceeds(setDoc(doc(d, `${L}/${r.collection}/b`), r.stored));
        await assertSucceeds(deleteDoc(doc(d, `${L}/${r.collection}/a`)));
      }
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

  it('a game that does not exist takes no documents, so nobody can fill the database under made-up IDs', async () => {
    await assertFails(setDoc(doc(db(), 'games/ghost/rolls/r1'), roll()));
    for (const r of records) await assertFails(setDoc(doc(db(), `games/ghost/${r.collection}/a`), r.stored));
  });
};
