// The limit of a free game, enforced by firestore.rules (`hasSeat` in packages/firebase/rules.ts). Rules cannot count documents, so these
// Functions count them.

// The parts of the Admin SDK used here, so this file needs no firebase-admin import.
interface Doc {
  get(): Promise<{ data(): { [field: string]: unknown } | undefined }>;
}
interface List {
  get(): Promise<{ docs: { id: string }[] }>;
}
interface Tx {
  get(doc: Doc): ReturnType<Doc['get']>;
  get(list: List): ReturnType<List['get']>;
  set(doc: Doc, data: { [field: string]: unknown }): unknown;
}
interface Paths {
  /** The characters of a game, by ID only: `.select()`. */
  characters: (gameId: string) => List;
  /** seats/{gameId} → { held, ids }: how many characters the game has, and which may come back. No browser reads or writes it. */
  seats: (gameId: string) => Doc;
  /** db.runTransaction */
  transaction: <T>(fn: (t: Tx) => Promise<T>) => Promise<T>;
}
type Character = { gameId: string; id: string };

/** The options of the two triggers. A trigger runs with the database: `us-central1` for one in `nam5`. */
export const SEATS = { document: 'games/{gameId}/characters/{id}', region: 'us-central1', maxInstances: 5 } as const;

/** What the two triggers do with the character that was made or deleted. */
export function seatCounter({ characters, seats, transaction }: Paths) {
  const count = ({ gameId, id }: Character, made: boolean) =>
    transaction(async (t) => {
      const alive = (await t.get(characters(gameId))).docs.map((d) => d.id);
      const before = ((await t.get(seats(gameId))).data()?.['ids'] ?? []) as string[];
      // A new character ends the wait for Undo of the ones deleted before it.
      const isNew = made && !before.includes(id);
      const ids = isNew ? alive : [...new Set([...before, ...alive, id])].sort();
      t.set(seats(gameId), { held: alive.length, ids });
    });
  return { made: (c: Character) => count(c, true), gone: (c: Character) => count(c, false) };
}
