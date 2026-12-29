// How the steading is saved, in the field `steading` of the game document.
import type { DocumentReference } from 'firebase/firestore';
import type { Paths, Store } from '@dice-jar/app';
import { mergeRemote } from '@dice-jar/diff';
import { createSaver, watchSaved } from '@dice-jar/firebase';
import { placesOf } from '@/gm-playbook/sections/SteadingPlaces/placeData';
import type { SteadingData } from '@/model';
import { readGame, withGame } from './gameDoc';
import { parseSteading } from './gameParsing';
import { sharedLists, type Lists } from './sharedLists';

/** Stored as arrays, and merged by ID, so that two devices can change different rows. */
const LISTS = ['residents', 'neighbors', 'places', 'gmImprovements'] as const;
/** A set of texts, which more than one device adds to. */
const SETS = ['removedFixedItems'];

/** The two maps are always there, so that each box saves on its own. The places are the ones that the page shows. */
const read = (raw: unknown): SteadingData => {
  const steading = parseSteading(raw) ?? {};
  return { ...steading, debilities: steading.debilities ?? {}, improvements: steading.improvements ?? {}, places: placesOf(steading) };
};
const listsOf = (s: SteadingData) =>
  Object.fromEntries(LISTS.map((name) => [name, s[name] ?? []])) as unknown as Lists<(typeof LISTS)[number]>;
const plainOf = ({ residents: _r, neighbors: _n, places: _p, gmImprovements: _g, ...plain }: SteadingData): SteadingData => plain;

const sharedOf = (ref: DocumentReference) =>
  sharedLists(ref, { names: LISTS, at: 'steading', of: (stored) => listsOf(read(stored['steading'])) });

/** Every field saves on its own and queues offline. The lists of people, places and improvements are the exception (see `sharedLists.ts`). */
export const steadingStore = ({ ref }: Paths): Store<SteadingData> => {
  const saver = createSaver();
  const games = new Map<string, ReturnType<typeof sharedOf>>();
  const listsIn = (g: string) => {
    const lists = games.get(g) ?? sharedOf(ref(g, ''));
    games.set(g, lists);
    return lists;
  };
  return {
    ...withGame,
    load: async (g) => {
      const game = await readGame(ref(g, ''));
      if (!game) return null;
      const steading = read(game['steading']);
      saver.read(g, plainOf(steading));
      listsIn(g).read(listsOf(steading));
      return steading;
    },
    save: async (g, _id, record) => {
      const steading = read(record); // as it comes back from the server, so that an empty value is not news
      await Promise.all([
        saver.save(ref(g, ''), g, plainOf(steading), { prefix: ['steading'], sets: SETS }),
        listsIn(g).save(listsOf(steading)),
      ]);
    },
    watch: (g, _id, onRemote) => {
      const stopPlain = watchSaved(
        saver,
        ref(g, ''),
        g,
        (snap) => plainOf(read(snap.data()?.['steading'])),
        (remote, base) =>
          onRemote(remote, (local) => ({ ...listsOf(local), ...mergeRemote(base, plainOf(read(local)), remote, SETS) }) as SteadingData),
        SETS,
      );
      const lists = listsIn(g);
      const stopLists = lists.watch((base, remote) =>
        onRemote(remote as SteadingData, (local) => ({ ...local, ...lists.merge(base, listsOf(read(local)), remote) }) as SteadingData),
      );
      return () => {
        stopPlain();
        stopLists();
      };
    },
  };
};
