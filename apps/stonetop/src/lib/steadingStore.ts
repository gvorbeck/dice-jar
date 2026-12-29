// How the steading is saved, in the field `steading` of the game document.
import { onSnapshot, runTransaction, type DocumentReference } from 'firebase/firestore';
import type { Paths, Store } from '@dice-jar/app';
import { mergeRemote, trackSaves } from '@dice-jar/diff';
import { createSaver, watchSaved } from '@dice-jar/firebase';
import { placesOf } from '@/gm-playbook/sections/SteadingPlaces/placeData';
import type { SteadingData } from '@/model';
import { db } from './firebase';
import { readGame, withGame } from './gameDoc';
import { parseSteading } from './gameParsing';
import { mergeLists, sameList } from './listById';

/** Stored as arrays, and merged by ID, so that two devices can change different rows. */
const LISTS = ['residents', 'neighbors', 'places', 'gmImprovements'] as const;
type Lists = Record<(typeof LISTS)[number], { id: string }[]>;
/** A set of texts, which more than one device adds to. */
const SETS = ['removedFixedItems'];

/** The two maps are always there, so that each box saves on its own. The places are the ones that the page shows. */
const read = (raw: unknown): SteadingData => {
  const steading = parseSteading(raw) ?? {};
  return { ...steading, debilities: steading.debilities ?? {}, improvements: steading.improvements ?? {}, places: placesOf(steading) };
};
const listsOf = (s: SteadingData) => Object.fromEntries(LISTS.map((name) => [name, s[name] ?? []])) as unknown as Lists;
const plainOf = ({ residents: _r, neighbors: _n, places: _p, gmImprovements: _g, ...plain }: SteadingData): SteadingData => plain;
const same = (a: Lists, b: Lists) => LISTS.every((name) => sameList(a[name], b[name]));
const merge = (base: Lists, mine: Lists, theirs: Lists) =>
  Object.fromEntries(LISTS.map((name) => [name, mergeLists(base[name], mine[name], theirs[name])])) as Lists;

const RETRY_MS = 4000;
const isOffline = (error: unknown) => (error as { code?: string } | null)?.code === 'unavailable';
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * The lists of one game. An array goes to the server whole, so each save merges it with the stored one in a transaction. Saves go one
 * after the other, in the order made: an Undo must not arrive before the removal that it undoes.
 * shortcut: a transaction needs the server. Without a connection a changed list waits in this tab, and a closed tab loses it. Keep each
 * row in its own document if tables lose people of the steading.
 */
const sharedLists = (ref: DocumentReference) => {
  const saves = trackSaves();
  const KEY = 'lists';
  let turn: Promise<unknown> = Promise.resolve();
  let running = 0;
  let late: Lists | undefined; // the newest state that arrived while a save was on its way
  let tell: ((base: Lists, remote: Lists) => void) | undefined;

  const hear = (remote: Lists) => {
    if (running) return void (late = remote); // it can lack what this tab just sent
    const base = saves.base(KEY) as Lists | undefined;
    if (!base || same(base, remote)) return;
    saves.read(KEY, remote);
    tell?.(base, remote);
  };
  const save = async (next: Lists) => {
    const base = saves.base(KEY) as Lists;
    if (same(base, next)) return;
    let before: Lists | undefined;
    let after: Lists | undefined;
    const write = (): Promise<void> =>
      runTransaction(db, async (tx) => {
        const game = await tx.get(ref);
        if (!game.exists()) throw new Error('Game not found: it may have been deleted.');
        before = listsOf(read(game.data()['steading']));
        const merged = merge(base, next, before);
        after = merged;
        const changed = LISTS.filter((name) => !sameList(base[name], next[name]));
        tx.update(ref, Object.fromEntries(changed.map((name) => [`steading.${name}`, merged[name]])));
      }).catch((error) => {
        after = undefined;
        if (!isOffline(error)) throw error;
        return wait(RETRY_MS).then(write);
      });
    running += 1;
    try {
      await saves.send(KEY, next, () => {
        const run = turn.then(write);
        turn = run.catch(() => {}); // a refused save holds up no other
        return run;
      });
    } finally {
      running -= 1;
      if (!running) {
        const news = late;
        late = undefined;
        if (after) hear(after); // what others changed before this save
        if (news && !(before && same(before, news))) hear(news); // and after it
      }
    }
  };
  return {
    read: (lists: Lists) => saves.read(KEY, lists),
    save,
    watch: (onRemote: NonNullable<typeof tell>) => {
      tell = onRemote;
      const stop = onSnapshot(
        ref,
        { includeMetadataChanges: true }, // else the end of a write of this tab is not reported
        (snap) => {
          if (snap.exists() && !snap.metadata.hasPendingWrites) hear(listsOf(read(snap.data()['steading'])));
        },
        () => {}, // offline or denied: the page keeps working from its own state
      );
      return () => {
        tell = undefined;
        stop();
      };
    },
  };
};

/** Every field saves on its own and queues offline. The lists of people, places and improvements are the exception (see `sharedLists`). */
export const steadingStore = ({ ref }: Paths): Store<SteadingData> => {
  const saver = createSaver();
  const games = new Map<string, ReturnType<typeof sharedLists>>();
  const listsIn = (g: string) => {
    const lists = games.get(g) ?? sharedLists(ref(g, ''));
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
      const stopLists = listsIn(g).watch((base, remote) =>
        onRemote(remote as SteadingData, (local) => ({ ...local, ...merge(base, listsOf(read(local)), remote) }) as SteadingData),
      );
      return () => {
        stopPlain();
        stopLists();
      };
    },
  };
};
