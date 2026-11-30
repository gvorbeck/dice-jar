import { getDoc, setDoc, updateDoc, type DocumentReference } from 'firebase/firestore';
import { diffPaths, trackSaves } from '@dice-jar/diff';
import { updatePairs } from '@dice-jar/firebase';

/** What this tab last read or wrote, per document. */
const saves = trackSaves();

/** Records what the server holds for `key` (call it with each snapshot). */
export const remember = saves.read;

/** Forgets a document that no longer exists. */
export const forget = (key: string) => saves.read(key, undefined);

/**
 * Writes `next` to `ref`: only the changed fields when this tab has read the document, otherwise the whole thing.
 * `existing` is for a caller that names a document that may already exist: it is read first so its fields can be diffed (against the stored form, not any cleaned-up copy a watcher keeps), never overwritten whole.
 * shortcut: a new document goes whole, so two devices creating the same id at once overwrite each other; new ids are fresh, so that doesn't happen today.
 */
export async function saveDiff(ref: DocumentReference, key: string, next: Record<string, unknown>, existing = false): Promise<void> {
  let before = saves.base(key);
  if (before === undefined && existing) {
    const snapshot = await getDoc(ref);
    if (snapshot.exists()) before = snapshot.data();
  }
  // updatedAt is stamped here, and only on a write that changes something else, so a save with nothing new costs no write.
  const leaves = before === undefined ? [] : diffPaths(before, next).filter(([path]) => path[0] !== 'updatedAt');
  if (before !== undefined && !leaves.length) return;
  const stamped = { ...next, updatedAt: Date.now() };
  const pairs = updatePairs([...leaves, [['updatedAt'], stamped.updatedAt]]);
  await saves.send(key, stamped, () => (before === undefined ? setDoc(ref, stamped) : updateDoc(ref, ...pairs)), before);
}
