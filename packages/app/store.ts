import { collection, deleteDoc, doc } from 'firebase/firestore';
import { createOnce, gameStore, newGame, watchAll } from '@dice-jar/firebase';
import { db } from './firebase';
import type { Lists, Stored } from './records';
import type { AnyRecord, Game, Paths } from './types';

const gameRef = (g: string) => doc(db, `games/${g}`);
/** The paths of one kind of record: the documents of a collection under the game. */
const pathsOf = (name: string): Paths => ({
  collection: (g) => collection(db, `games/${g}/${name}`),
  ref: (g, id) => doc(db, `games/${g}/${name}/${id}`),
});

/** Rejects with Error('taken') when the ID is in use. */
export const createGame = (id: string) => createOnce(gameRef(id), newGame());

const stored = (id: string, data: Stored['data']): Stored => ({ id, data });
// shortcut: a `single` record (one for each game, in the game document) has no list here; the first game with one adds it.
const listed = (game: Game) => game.records.flatMap((r) => (r.collection ? [{ ...r, at: pathsOf(r.collection) }] : []));

/** What the Game page reads and writes. */
export function storeOf(game: Game) {
  const records = listed(game);
  const characters = pathsOf('characters');
  const { subGame, subRolls, olderRolls, exportGame, addCharacters } = gameStore({
    game: gameRef,
    characters: characters.collection,
    character: characters.ref,
    rolls: (g) => collection(db, `games/${g}/rolls`),
    toCard: stored,
    app: game.site.name,
  });
  return { subGame, subRolls, olderRolls, exportGame, addCharacters, subRecords: subRecords(records) };
}

/** Every list of the game in one value. A list that is not in yet, or that failed, holds up no other one. */
const subRecords = (records: ReturnType<typeof listed>) => (g: string, ok: (lists: Lists) => void) => {
  let lists: Lists = {};
  const stops = records.map(({ path, at }) => {
    const set = (list: Lists[string]) => ok((lists = { ...lists, [path]: list }));
    return watchAll(
      at.collection(g),
      stored,
      (data) => set({ data }),
      (error) => set({ error }),
    );
  });
  return () => stops.forEach((stop) => stop());
};

export const deleteRecord = ({ collection: name }: AnyRecord, g: string, id: string) => deleteDoc(pathsOf(name!).ref(g, id));

/** The store of one kind of record. It loads the view, which has the shape of the record. */
export async function openStore({ collection: name, load }: AnyRecord) {
  if (!name) throw new Error('This record has no collection');
  const view = await load();
  return { view, store: view.store(pathsOf(name)) };
}
