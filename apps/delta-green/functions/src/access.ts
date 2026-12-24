// Functions skip the Firestore rules, so a Function that acts for a browser asks the rules' own question first.
import { gamePath, membersPath } from '../../src/lib/paths';

interface Db {
  doc: (path: string) => { get: () => Promise<{ exists: boolean; get: (field: string) => unknown }> };
}

/** Whether a browser with this anonymous sign-in may enter the game: it has no password, or the browser gave it. */
export async function mayEnter(db: Db, gameId: string, uid: string | undefined) {
  if (!(await db.doc(gamePath(gameId)).get()).get('locked')) return true;
  return !!uid && (await db.doc(`${membersPath(gameId)}/${uid}`).get()).exists;
}
