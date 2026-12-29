// Lists that two devices change at once. An array goes to the server whole, so each save merges it by ID with the stored one.
import {
  deleteField,
  getDocFromCache,
  onSnapshot,
  runTransaction,
  updateDoc,
  type DocumentData,
  type DocumentReference,
} from 'firebase/firestore';
import { trackSaves } from '@dice-jar/diff';
import { db } from './firebase';
import { mergeLists, sameList } from './listById';

export type Lists<K extends string> = Record<K, { id: string }[]>;
interface Shape<K extends string> {
  names: readonly K[];
  /** The path of the map that holds the lists: `data.playbookFeatures`. */
  at: string;
  /** The lists of a stored document, as the page holds them. */
  of: (stored: DocumentData) => Lists<K>;
  /** An empty list is no field. */
  dropsEmpty?: true;
  /**
   * Without a connection a change goes in the queue of this browser, on top of its own copy.
   * shortcut: two devices that change different rows while one is offline can undo each other's change. Upgrade: a document for each row.
   */
  queues?: true;
}

const RETRY_MS = 4000;
const isOffline = (error: unknown) => (error as { code?: string } | null)?.code === 'unavailable';
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * The lists of one document. Each save is a transaction. Saves go one after the other, in the order made: an Undo must not arrive before
 * the removal that it undoes.
 * shortcut: a transaction needs the server. Without a connection a changed list waits in this tab, and a closed tab loses it, unless it
 * `queues`. Keep each row in its own document if tables lose rows.
 */
export const sharedLists = <K extends string>(ref: DocumentReference, { names, at, of, dropsEmpty, queues }: Shape<K>) => {
  const saves = trackSaves();
  const KEY = 'lists';
  let turn: Promise<unknown> = Promise.resolve();
  let running = 0;
  let queued = 0; // changes in the queue of this browser that the server does not have yet
  let late: Lists<K> | undefined; // the newest state that arrived while a save was on its way
  let tell: ((base: Lists<K>, remote: Lists<K>) => void) | undefined;

  const same = (a: Lists<K>, b: Lists<K>) => names.every((name) => sameList(a[name], b[name]));
  const merge = (base: Lists<K>, mine: Lists<K>, theirs: Lists<K>) =>
    Object.fromEntries(names.map((name) => [name, mergeLists(base[name], mine[name], theirs[name])])) as Lists<K>;

  const hear = (remote: Lists<K>) => {
    if (running) return void (late = remote); // it can lack what this tab just sent
    const base = saves.base(KEY) as Lists<K> | undefined;
    if (!base || same(base, remote)) return;
    saves.read(KEY, remote);
    tell?.(base, remote);
  };
  const save = async (next: Lists<K>) => {
    const base = saves.base(KEY) as Lists<K>;
    if (same(base, next)) return;
    let before: Lists<K> | undefined;
    let after: Lists<K> | undefined;
    /** What to write on top of `stored`. */
    const changeOf = (stored: DocumentData | undefined) => {
      if (!stored) throw new Error('The document was not found: it may have been deleted.');
      before = of(stored);
      const merged = merge(base, next, before);
      after = merged;
      const changed = names.filter((name) => !sameList(base[name], next[name]));
      return Object.fromEntries(
        changed.map((name) => [`${at}.${name}`, dropsEmpty && !merged[name].length ? deleteField() : merged[name]]),
      );
    };
    // `sent` ends when the server has the change. The next save does not wait for it, so that it is in the queue too.
    const queue = async () => {
      const change = changeOf((await getDocFromCache(ref)).data());
      queued += 1;
      const sent = updateDoc(ref, change)
        .catch((error: unknown) => {
          after = undefined; // refused, so the server does not hold it
          throw error;
        })
        .finally(() => (queued -= 1));
      return { sent };
    };
    const write = async (): Promise<{ sent?: Promise<void> }> => {
      // A transaction does not see what still waits in the queue, and would take it for removed.
      if (queues && (!navigator.onLine || queued)) return queue();
      try {
        await runTransaction(db, async (tx) => void tx.update(ref, changeOf((await tx.get(ref)).data())));
        return {};
      } catch (error) {
        after = undefined;
        if (!isOffline(error)) throw error;
        if (queues) return queue(); // the connection can be gone while the browser still says it is there
        return wait(RETRY_MS).then(write);
      }
    };
    running += 1;
    try {
      await saves.send(KEY, next, () => {
        const run = turn.then(write);
        turn = run.catch(() => {}); // a refused save holds up no other
        return run.then(({ sent }) => sent);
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
    merge,
    read: (lists: Lists<K>) => saves.read(KEY, lists),
    save,
    watch: (onRemote: NonNullable<typeof tell>) => {
      tell = onRemote;
      const stop = onSnapshot(
        ref,
        { includeMetadataChanges: true }, // else the end of a write of this tab is not reported
        (snap) => {
          if (snap.exists() && !snap.metadata.hasPendingWrites) hear(of(snap.data()));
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
