import { collection, deleteDoc, doc } from 'firebase/firestore';
import { createOnce, gameStore, newGame, watchAll } from '@dice-jar/firebase';
import { db } from './firebase';
import type { Lists, Stored } from './records';
import type { AnyRecord, Game, GameRoll, OpenView, Paths } from './types';

const gameRef = (g: string) => doc(db, `games/${g}`);
/** The paths of one kind of record: the documents of a collection under the game. */
const pathsOf = (name: string): Paths => ({
  collection: (g) => collection(db, `games/${g}/${name}`),
  ref: (g, id) => doc(db, `games/${g}/${name}/${id}`),
});

/** Rejects with Error('taken') when the ID is in use. */
export const createGame = ({ doc: own }: Game, id: string) => createOnce(gameRef(id), { ...newGame(), ...own?.fresh() });

const stored = (id: string, data: Stored['data']): Stored => ({ id, data });
/** A `single` record is in the game document. It is made with its game. */
const inGame: Paths = {
  collection: () => {
    throw new Error('This record has no collection');
  },
  ref: gameRef,
};
/** The records that have a list. */
const listed = (game: Game) => game.records.flatMap((r) => (r.collection ? [{ ...r, at: pathsOf(r.collection) }] : []));

/** What the pages of a game read and write. */
export function storeOf(game: Game) {
  const records = listed(game);
  const characters = pathsOf(game.records[0]?.collection ?? 'characters'); // a backup holds the first record
  const rolls = (g: string) => collection(db, `games/${g}/rolls`);
  const store = gameStore({
    game: gameRef,
    characters: characters.collection,
    character: characters.ref,
    rolls,
    toCard: stored,
    app: game.site.name,
    readRoll: game.rolls?.read,
  });
  const { subGame, subRolls, olderRolls, exportGame, addCharacters } = store;
  const logRoll = (g: string, { data, ...roll }: GameRoll) =>
    game.rolls ? game.rolls.log(rolls(g), { ...roll, ...(data && { data }) }) : store.logRoll(g, roll);
  return { subGame, subRolls, olderRolls, logRoll, exportGame, addCharacters, subRecords: subRecords(records) };
}

/** Every list of the game in one value. A list that is not in yet, or that failed, holds up no other one. */
const subRecords = (records: ReturnType<typeof listed>) => (g: string, ok: (lists: Lists) => void) => {
  let lists: Lists = {};
  const stops = records.map(({ path, order, at }) => {
    const set = (list: Lists[string]) => ok((lists = { ...lists, [path]: list }));
    return watchAll(
      at.collection(g),
      stored,
      (data) => set({ data }),
      (error) => set({ error }),
      order,
    );
  });
  return () => stops.forEach((stop) => stop());
};

export const deleteRecord = ({ collection: name }: AnyRecord, g: string, id: string) => deleteDoc(pathsOf(name!).ref(g, id));

/** The store of one kind of record. The view has the shape of the record. */
export const storeFor = ({ collection: name }: AnyRecord, view: OpenView) => view.store(name ? pathsOf(name) : inGame);

export async function openStore(record: AnyRecord) {
  const view = await record.load();
  return { view, store: storeFor(record, view) };
}
