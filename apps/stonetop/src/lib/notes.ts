// The notes that a game shares: HTML at `notes.<key>` of the game document, and at `notesLocks.<key>` who types now.
// A key is 'gm', 'steading' or a character id (a UUID): no dots. One tab types at a time (lib/useNotesLock.ts).
import { doc, runTransaction, updateDoc } from 'firebase/firestore';
import { GAMES_COLLECTION } from '@/lib/constants';
import { db } from '@/lib/firebase';
import { NOTES_CLIENT_ID, NOTES_STALE_MS } from '@/lib/sharedNotes';
import { isNumber, isPlainObject } from '@/lib/typeGuards';

const refOf = (gameId: string) => doc(db, GAMES_COLLECTION, gameId);
const lockIn = (data: Record<string, unknown>, key: string) => {
  const locks = data['notesLocks'];
  const lock = isPlainObject(locks) ? locks[key] : undefined;
  return isPlainObject(lock) ? lock : undefined;
};

export const saveNotes = (gameId: string, key: string, html: string): Promise<void> => updateDoc(refOf(gameId), { [`notes.${key}`]: html });

// Resolves true if this tab now holds the lock. Transactional so two tabs whose first keystrokes
// cross can't both win. The staleness check compares the holder's clock to ours — a skew of a few
// seconds only shortens or lengthens the abandoned-lock window, it can't break a live lock.
export const claimNotes = (gameId: string, key: string): Promise<boolean> =>
  runTransaction(db, async (tx) => {
    const snap = await tx.get(refOf(gameId));
    if (!snap.exists()) throw new Error('Game not found — it may have been deleted.');
    const lock = lockIn(snap.data(), key);
    const heldByOther = lock && lock['clientId'] !== NOTES_CLIENT_ID && isNumber(lock['at']) && Date.now() - lock['at'] < NOTES_STALE_MS;
    if (heldByOther) return false;
    tx.update(refOf(gameId), { [`notesLocks.${key}`]: { clientId: NOTES_CLIENT_ID, at: Date.now() } });
    return true;
  });

// Heartbeat while typing. It only re-stamps our own lock — never extends (or recreates) one another tab has since taken.
export const refreshNotes = (gameId: string, key: string): Promise<void> =>
  runTransaction(db, async (tx) => {
    const snap = await tx.get(refOf(gameId));
    if (!snap.exists() || lockIn(snap.data(), key)?.['clientId'] !== NOTES_CLIENT_ID) return;
    tx.update(refOf(gameId), { [`notesLocks.${key}.at`]: Date.now() });
  });

// Save the final content and drop the lock in one write, so other tabs see the new text arrive in
// the same snapshot that re-enables their editor. The content is written even if another tab has
// since taken over an abandoned lock, so this tab's edit is never silently dropped.
export const releaseNotes = (gameId: string, key: string, html: string): Promise<void> =>
  runTransaction(db, async (tx) => {
    const snap = await tx.get(refOf(gameId));
    if (!snap.exists()) throw new Error('Game not found — it may have been deleted.');
    const ours = lockIn(snap.data(), key)?.['clientId'] === NOTES_CLIENT_ID;
    tx.update(refOf(gameId), { [`notes.${key}`]: html, ...(ours && { [`notesLocks.${key}`]: null }) });
  });
