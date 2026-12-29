import {
  deleteField,
  collection,
  doc,
  getDoc,
  getDocsFromCache,
  getDocs,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { GAMES_COLLECTION } from '@/lib/constants';
import { assembleGame, restoredLevel, splitGame, type Stored } from '@/lib/gameShape';
import { stripUndefined, UserFacingError } from '@/lib/gameMutations';
import { generateId } from '@/lib/id';
import { ROLL_TEXT_MAX_LENGTH } from '@/lib/constants';
import { isPlainObject } from '@/lib/typeGuards';
import type { Character, LoggedRoll } from '@/model';

// Reads and writes for a game moved to subcollections (schemaVersion 2; see MIGRATION.md).

type Raw = Record<string, unknown>;

const charactersCol = (gameId: string) => collection(db, GAMES_COLLECTION, gameId, 'characters');
const rollsCol = (gameId: string) => collection(db, GAMES_COLLECTION, gameId, 'rolls');
const threatsCol = (gameId: string) => collection(db, GAMES_COLLECTION, gameId, 'threats');
const characterRef = (gameId: string, id: string) => doc(db, GAMES_COLLECTION, gameId, 'characters', id);
const rollRef = (gameId: string, id: string) => doc(db, GAMES_COLLECTION, gameId, 'rolls', id);
const threatRef = (gameId: string, id: string) => doc(db, GAMES_COLLECTION, gameId, 'threats', id);

// A batch holds at most 500 writes; stay well under it.
const MAX_BATCH = 450;

const storedDocs = async (col: ReturnType<typeof collection>): Promise<Stored[]> =>
  (await getDocs(col)).docs.map((d) => ({ id: d.id, data: d.data() as Raw }));

/** Asks the server for the party, so that the page's listener has it too. Offline it settles for the copy of this browser. */
export const askForParty = (gameId: string) => storedDocs(charactersCol(gameId));

// The collection as this tab holds it: the page's listener keeps it current and it includes this tab's unconfirmed writes, so it can be read offline.
const cachedDocs = async (col: ReturnType<typeof collection>): Promise<Stored[]> =>
  (await getDocsFromCache(col).catch(() => getDocs(col))).docs.map((d) => ({ id: d.id, data: d.data() as Raw }));

/** A game with a password refuses the read, so it exists: its page asks for the password. */
export const gameExists = async (gameId: string) => {
  try {
    return (await getDoc(doc(db, GAMES_COLLECTION, gameId))).exists();
  } catch (error) {
    if ((error as { code?: string } | null)?.code === 'permission-denied') return true;
    throw error;
  }
};

const isNotFound = (error: unknown) => (error as { code?: string } | null)?.code === 'not-found';

const nextOrder = (items: Stored[]) => Math.max(-1, ...items.map((i) => Number(i.data['order']) || 0)) + 1;

// Everything but the roll log, which is long and billed by the document.
const readParty = async (gameId: string): Promise<{ game: Raw; characters: Stored[]; threats: Stored[] } | undefined> => {
  const [game, characters, threats] = await Promise.all([
    getDoc(doc(db, GAMES_COLLECTION, gameId)),
    storedDocs(charactersCol(gameId)),
    storedDocs(threatsCol(gameId)),
  ]);
  return game.exists() ? { game: game.data() as Raw, characters, threats } : undefined;
};

// A restore removes rolls, or adds ones from the past. A roll just made is play, also from a clock up to an hour slow.
const CLOCK_SKEW_MS = 3_600_000;
const sameLog = (first: Stored[], second: Stored[]) => {
  const newest = first.reduce((max, r) => Math.max(max, Number(r.data['createdAt'])), -Infinity);
  const kept = new Set(first.map((r) => r.id));
  const old = second.filter((r) => kept.has(r.id) || !(Number(r.data['createdAt']) > newest - CLOCK_SKEW_MS));
  return JSON.stringify(first) === JSON.stringify(old);
};

// shortcut: an export between a restore's first batch and its clean-up still holds the old rolls, upgrade when a game field can mark the end.
/** The game as the one-document shape, for exports, read again until a restore running meanwhile cannot have left a mix of old and new. */
export const readMovedGame = async (gameId: string): Promise<Raw> => {
  for (let attempt = 0; attempt < 3; attempt++) {
    const before = await readParty(gameId);
    const rolls = await storedDocs(rollsCol(gameId));
    const after = await readParty(gameId);
    if (!before || !after) throw new Error('Game not found — it may have been deleted.');
    if (JSON.stringify(before) !== JSON.stringify(after)) continue;
    // A restore changes the party first and deletes old rolls later, so a game that had one gets its log compared too.
    if (after.game['restoreToken'] && !sameLog(rolls, await storedDocs(rollsCol(gameId)))) continue;
    return assembleGame(after.game, after.characters, rolls, after.threats);
  }
  throw new Error('The game kept changing while it was being read. Try again in a moment.');
};

/** Saves the name of the game. Queues offline: `onRejected` hears of a refusal. */
export const renameGame = (gameId: string, name: string, onRejected: (error: unknown) => void) =>
  void updateDoc(doc(db, GAMES_COLLECTION, gameId), { name }).catch(onRejected);

// A game saved without a name fails firestore.rules on every write but a rename: give it the empty name the parser already shows.
// A transaction, so a copy from the offline cache cannot overwrite a name another device has set since; a failure retries on the next open.
export const nameMissingGame = (gameId: string) => {
  const ref = doc(db, GAMES_COLLECTION, gameId);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists() && typeof snap.data()['name'] !== 'string') tx.update(ref, { name: '' });
  }).catch(() => {});
};

/**
 * Adds a character and gives its id, or undefined when the party already has that id or playbook, so a double-tap cannot add it twice.
 * A character with its playbook as id takes that document in a transaction, so two devices cannot both add the playbook.
 * Offline there is no transaction, so it queues under a new id, and `onRejected` hears of a refusal.
 */
export const addCharacter = async (
  gameId: string,
  character: Character,
  onRejected: (error: unknown) => void,
): Promise<string | undefined> => {
  const current = await cachedDocs(charactersCol(gameId));
  const takesSlot = character.id === character.playbook;
  if (current.some((c) => c.id === character.id || (takesSlot && c.data['playbook'] === character.playbook))) return undefined;
  const data = stripUndefined({ ...character, order: nextOrder(current) });
  const queue = (id: string) => {
    setDoc(characterRef(gameId, id), { ...data, id }).catch(onRejected);
    return id;
  };
  if (!takesSlot) return queue(character.id);
  if (!navigator.onLine) return queue(generateId());
  const slot = characterRef(gameId, character.id);
  const game = doc(db, GAMES_COLLECTION, gameId);
  try {
    return await runTransaction(db, async (tx) => {
      const stored = (await tx.get(game)).data();
      if ((await tx.get(slot)).exists()) return undefined;
      // A removed character of this playbook left its notes under the same id.
      const left = ['notes', 'notesLocks'].filter((field) => stored?.[field]?.[character.id] !== undefined);
      if (left.length > 0) tx.update(game, Object.fromEntries(left.map((field) => [`${field}.${character.id}`, deleteField()])));
      tx.set(slot, data);
      return character.id;
    });
  } catch (error) {
    // The connection can be gone while the browser still says it is there.
    if ((error as { code?: string }).code === 'unavailable') return queue(generateId());
    throw error;
  }
};

/**
 * Puts `ids` first, in that order; a character another player added meanwhile keeps its place after them. Queues offline, like the other changes.
 * One batch, so the party is never left half reordered. If a character was removed meanwhile the batch is refused as a whole, and is tried once more on the party as it is by then.
 */
export const reorderCharacters = async (gameId: string, ids: string[], onRejected: (error: unknown) => void): Promise<void> => {
  const send = async (retryIfGone: boolean): Promise<void> => {
    const current = await cachedDocs(charactersCol(gameId));
    const named = new Set(ids);
    const known = new Set(current.map((c) => c.id));
    const rest = [...current].sort((a, b) => Number(a.data['order']) - Number(b.data['order'])).filter((c) => !named.has(c.id));
    const inOrder = [...ids.filter((id) => known.has(id)), ...rest.map((c) => c.id)];
    // Every position is written, not only the ones this tab's copy says moved: skipping any could leave two characters on one place after another device reordered meanwhile.
    const batch = writeBatch(db);
    inOrder.forEach((id, order) => batch.update(characterRef(gameId, id), { order }));
    batch.commit().catch((error) => (isNotFound(error) && retryIfGone ? send(false).catch(onRejected) : onRejected(error)));
  };
  await send(true);
};

/** Writes a roll (new, or an existing one edited in place). The log keeps every roll. Queues offline, like the other changes. */
export const logRoll = async (gameId: string, logged: LoggedRoll, onRejected: (error: unknown) => void): Promise<void> => {
  // A custom move can have any name, and the rules refuse a roll with a label over the cap: shorten it so the roll still reaches the log.
  const clip = (text?: string) => {
    const cut = text?.slice(0, ROLL_TEXT_MAX_LENGTH);
    return cut && /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut; // never leave half of an emoji
  };
  const roll = {
    ...logged,
    characterName: clip(logged.characterName) ?? '',
    moveName: clip(logged.moveName) ?? '',
    resource: clip(logged.resource),
  };
  const before = await cachedDocs(rollsCol(gameId));
  const prior = before.find((r) => r.id === roll.id);
  const order = prior ? Number(prior.data['order']) : nextOrder(before);
  setDoc(rollRef(gameId, roll.id), stripUndefined({ ...roll, order })).catch(onRejected);
};

/**
 * Replaces a moved game with the contents of a backup, in one batch: nothing is left of the old characters and rolls, and no half-restored
 * party is ever visible. A log longer than the batch has room for comes in later batches, oldest rolls last.
 */
export const replaceGame = async (gameId: string, backup: Raw): Promise<void> => {
  const gameRef = doc(db, GAMES_COLLECTION, gameId);
  // Read before the party: a restore that lands after this makes the transaction below refuse, so two restores never mix.
  const before = (await getDoc(gameRef)).data()?.['restoreToken'];
  const [characters, threats] = await Promise.all([storedDocs(charactersCol(gameId)), storedDocs(threatsCol(gameId))]);
  // A backup from before characters had a level has none: give it the level the reader would, which the rules require.
  const repaired = Array.isArray(backup['characters'])
    ? backup['characters'].map((c) => (isPlainObject(c) ? { ...c, level: restoredLevel(c['level']) ?? c['level'] } : c))
    : backup['characters'];
  const result = splitGame({ ...backup, characters: repaired });
  if (!result.ok) throw new UserFacingError(`That backup can't be restored: ${result.problems.join('; ')}`);
  const { split } = result;
  // The game's own rolls are not in the count: the log has no cap, so the clean-up below deletes them. Neither are the backup's: the log
  // has no cap, so the rolls that do not fit go in the batches after the first.
  // The 1 is the game document itself.
  const party = 1 + characters.length + threats.length + split.characters.length + split.threats.length;
  if (party > MAX_BATCH) throw new UserFacingError('That backup is too large to restore in one step.');
  // The newest rolls go first, so the log the page shows is whole once the first batch lands.
  const rolls = [...split.rolls].sort((a, b) => Number(b.data['createdAt']) - Number(a.data['createdAt']));
  const firstRolls = rolls.slice(0, MAX_BATCH - party);
  const laterRolls = rolls.slice(MAX_BATCH - party);
  // Marks this restore as the latest, so the clean-up below never deletes what a later restore wrote.
  const token = generateId();
  await runTransaction(db, async (tx) => {
    const current = (await tx.get(gameRef)).data();
    if (current?.['restoreToken'] !== before) {
      throw new UserFacingError('Someone else restored this game while this was running. Nothing was changed; try again.');
    }
    // Premium and the password stay with the game: only a Function writes them, and the rules refuse a restore that drops them.
    const premium = current?.['supporterUntil'];
    const locked = current?.['locked'];
    tx.set(gameRef, {
      ...split.game,
      restoreToken: token,
      ...(premium !== undefined && { supporterUntil: premium }),
      ...(locked !== undefined && { locked }),
    });
    characters.forEach((c) => tx.delete(characterRef(gameId, c.id)));
    threats.forEach((t) => tx.delete(threatRef(gameId, t.id)));
    split.characters.forEach((c) => tx.set(characterRef(gameId, c.id), c.data));
    firstRolls.forEach((r) => tx.set(rollRef(gameId, r.id), r.data));
    split.threats.forEach((t) => tx.set(threatRef(gameId, t.id), t.data));
  });

  // shortcut: a restore cut short here (a closed tab, a failed batch) leaves the older rolls missing and the old ones in place; an error
  // toast shows, the import dialog stays open with the file, and restoring it again finishes the restore. Stage the rolls first if that is ever seen.
  for (let i = 0; i < laterRolls.length; i += MAX_BATCH) {
    const group = laterRolls.slice(i, i + MAX_BATCH);
    // A later restore wins: these rolls belong to this one only.
    await runTransaction(db, async (tx) => {
      if ((await tx.get(gameRef)).data()?.['restoreToken'] === token) group.forEach((r) => tx.set(rollRef(gameId, r.id), r.data));
    });
  }

  // shortcut: a stray added after this read survives; upgrade with a write guard on the party if restores run during play.
  const kept = new Set([
    ...split.characters.map((c) => characterRef(gameId, c.id).path),
    ...split.rolls.map((r) => rollRef(gameId, r.id).path),
    ...split.threats.map((t) => threatRef(gameId, t.id).path),
  ]);
  const [nowCharacters, nowRolls, nowThreats] = await Promise.all([
    storedDocs(charactersCol(gameId)),
    storedDocs(rollsCol(gameId)),
    storedDocs(threatsCol(gameId)),
  ]);
  const strays = [
    ...nowCharacters.map((c) => characterRef(gameId, c.id)),
    ...nowRolls.map((r) => rollRef(gameId, r.id)),
    ...nowThreats.map((t) => threatRef(gameId, t.id)),
  ].filter((ref) => !kept.has(ref.path));
  const groups = Array.from({ length: Math.ceil(strays.length / MAX_BATCH) }, (_, i) => strays.slice(i * MAX_BATCH, (i + 1) * MAX_BATCH));
  await Promise.all(
    groups.map((group) =>
      runTransaction(db, async (tx) => {
        if ((await tx.get(gameRef)).data()?.['restoreToken'] === token) group.forEach((ref) => tx.delete(ref));
      }),
    ),
  );
};
