import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import {
  FieldPath,
  addDoc,
  arrayRemove,
  arrayUnion,
  connectFirestoreEmulator,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocsFromServer,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  writeBatch,
  type CollectionReference,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
} from 'firebase/firestore';
import { REMOVED, at, diffPaths, setDelta, trackSaves, type Change, mergeRemote } from '@dice-jar/diff';
import { MAX_DETAIL, MAX_LABEL } from './limits.ts';

// Config field -> the Vite env var it reads (see the app's .env.example). Fail loud at startup rather than as opaque Firestore errors.
const envVars = {
  apiKey: 'VITE_FIREBASE_API_KEY',
  authDomain: 'VITE_FIREBASE_AUTH_DOMAIN',
  projectId: 'VITE_FIREBASE_PROJECT_ID',
  storageBucket: 'VITE_FIREBASE_STORAGE_BUCKET',
  messagingSenderId: 'VITE_FIREBASE_MESSAGING_SENDER_ID',
  appId: 'VITE_FIREBASE_APP_ID',
} as const;

type Env = Record<string, string | boolean | undefined>;

/**
 * The app's Firestore, from its Vite env (pass `import.meta.env`).
 * The persistent cache lets pages open and writes queue while offline; the multi-tab manager keeps several open sheets coherent.
 * VITE_FIRESTORE_EMULATOR ("host:port") points browser tests at the local emulator, never at production data.
 * VITE_APPCHECK_SITE_KEY turns App Check on (off without it, and always off against the emulator).
 */
export function initFirestore(env: Env) {
  const missing = Object.values(envVars).filter((v) => !env[v]);
  if (missing.length) throw new Error(`Missing Firebase env vars: ${missing.join(', ')}. See .env.example.`);
  const app = initializeApp(Object.fromEntries(Object.entries(envVars).map(([k, v]) => [k, env[v]])));

  const emulator = env['VITE_FIRESTORE_EMULATOR']; // "host:port"
  const siteKey = env['VITE_APPCHECK_SITE_KEY'];
  // Dev only (never in a build): a debug token registered in the console lets localhost pass App Check against production.
  if (env['DEV'] && env['VITE_APPCHECK_DEBUG_TOKEN'])
    Object.assign(globalThis, { FIREBASE_APPCHECK_DEBUG_TOKEN: env['VITE_APPCHECK_DEBUG_TOKEN'] });
  if (siteKey && !emulator)
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(String(siteKey)), isTokenAutoRefreshEnabled: true });

  const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  if (typeof emulator === 'string' && emulator) {
    const [host, port] = emulator.split(':');
    connectFirestoreEmulator(db, host || 'localhost', Number(port));
  }
  return { app, db };
}

/** `diffPaths` changes → the field/value pairs `updateDoc`, `batch.update` and `tx.update` take, each path under `prefix`; a removal deletes the field. Call it only with changes. */
export const updatePairs = (changes: Change[], prefix: string[] = []) =>
  changes.flatMap(([path, value]) => [new FieldPath(...prefix, ...path), value === REMOVED ? deleteField() : value]) as [
    FieldPath,
    unknown,
    ...unknown[],
  ];

interface SaveOptions {
  /** Where the value sits in the document, for example `['character']`; empty when the value is the document. */
  prefix?: string[];
  /** Fields sent in the same write beside the changed leaves, for example a summary and `updatedAt`. */
  extra?: Record<string, unknown>;
  /** Gets the changed leaves, before the write is sent. Not called when nothing changed. */
  onChange?: (leaves: Change[]) => void;
  /** Dot paths (below the prefix) of arrays that other writers also add to: sent as additions and removals, not replaced. */
  sets?: string[];
  /**
   * A top-level field set to the time of the save, only when a leaf other than it changed: a save with nothing new writes
   * nothing, and a value that lacks the field does not delete it.
   */
  stamp?: string;
}

/**
 * What this tab last read or wrote of each document, and the save that sends only what changed since, so two devices editing
 * different fields of one document do not overwrite each other. `read` records what the server holds; `save` takes the
 * document reference from the app, so shared code never builds a path.
 * A write counts as sent as soon as it is queued (offline it is not acknowledged until the server is back). The promise
 * rejects when the server rejects the write, and the next save sends those leaves again.
 * shortcut: a value this tab never read goes whole, as the field at `prefix`, so it needs a document that exists and a prefix;
 * a whole document that may not exist yet goes through saveDoc.
 */
export function createSaver() {
  const saves = trackSaves();
  const leaving = new Map<string, Set<object>>();
  const send = (key: string, next: unknown, write: () => Promise<void>) => {
    const mark = {};
    const marks = leaving.get(key) ?? new Set();
    leaving.set(key, marks.add(mark));
    return saves.send(key, next, write).finally(() => marks.delete(mark));
  };
  const save = (
    ref: DocumentReference,
    key: string,
    next: unknown,
    { prefix = [], extra = {}, onChange, sets, stamp }: SaveOptions = {},
  ) => {
    const before = saves.base(key);
    const leaves = diffPaths(before, next).filter(([path]) => !stamp || path[0] !== stamp);
    // A whole value with no prefix is the whole document, which updateDoc cannot write (and FieldPath() needs a name).
    if (!prefix.length && leaves.some(([path]) => !path.length))
      return Promise.reject(new Error('read the document first, or save under a prefix'));
    if (stamp && !leaves.length) return Promise.resolve();
    if (leaves.length) onChange?.(leaves);
    const isSet = ([path, v]: Change) => v !== REMOVED && !!sets?.includes(path.join('.'));
    const main: unknown[] = [],
      removals: unknown[] = [];
    const plain = leaves.filter((l) => !isSet(l));
    if (plain.length) main.push(...updatePairs(plain, prefix));
    for (const [path, v] of leaves.filter(isSet)) {
      const field = new FieldPath(...prefix, ...path);
      const { add, remove } = setDelta(at(before, path), v);
      if (add.length) main.push(field, arrayUnion(...add));
      if (remove.length) removals.push(field, arrayRemove(...remove));
    }
    const stamped = stamp ? { [stamp]: Date.now() } : {};
    const pairs = [...main, ...Object.entries({ ...extra, ...stamped }).flat()];
    if (!pairs.length && !removals.length) return Promise.resolve();
    const sent = stamp ? { ...(next as object), ...stamped } : next;
    if (!sets) return send(key, sent, () => updateDoc(ref, ...(pairs as [string, unknown, ...unknown[]])));
    // A union and a removal cannot touch one field in one update, so removals go in a second update of the same batch.
    const batch = writeBatch(ref.firestore);
    if (removals.length) batch.update(ref, ...(removals as [string, unknown, ...unknown[]]));
    if (pairs.length) batch.update(ref, ...(pairs as [string, unknown, ...unknown[]]));
    return send(key, sent, () => batch.commit());
  };
  return {
    read: saves.read,
    /** What this tab last read or wrote under `key`; undefined when it has read nothing. */
    base: saves.base,
    /** Whether a write under `key` was sent that the local copy of the document does not have yet. */
    isLeaving: (key: string) => !!leaving.get(key)?.size,
    /** The local copy has every write sent under `key`. */
    left: (key: string) => leaving.get(key)?.clear(),
    save,
    /**
     * Saves a whole document, stamped with `updatedAt`: only the changed fields once this tab has read it, otherwise all of it.
     * `existing` is for a caller that names a document that may exist already: it is read first so its fields can be diffed, never overwritten whole.
     * shortcut: a new document goes whole, so two devices creating the same id at once overwrite each other; new ids are fresh, so that does not happen today.
     */
    saveDoc: async (ref: DocumentReference, key: string, next: DocumentData, existing = false) => {
      if (saves.base(key) === undefined && existing) {
        const snapshot = await getDoc(ref);
        if (snapshot.exists()) saves.read(key, snapshot.data());
      }
      if (saves.base(key) !== undefined) return save(ref, key, next, { stamp: 'updatedAt' });
      const created = { ...next, updatedAt: Date.now() };
      return send(key, created, () => setDoc(ref, created));
    },
  };
}

/**
 * Reads `ref` inside a transaction, lets `edit` say what it held (`before`) and what it should hold (`after`), and writes only the
 * leaves that differ. The server reruns it on fresh data if another device wrote meanwhile, so a check in `edit` is never made against a
 * stale copy. `edit` throws to refuse. Online only: resolves once the server accepts the write, and rejects if it refuses.
 */
export const saveGuarded = (ref: DocumentReference, edit: (snap: DocumentSnapshot) => [before: unknown, after: unknown]) =>
  runTransaction(ref.firestore, async (tx) => {
    const [before, after] = edit(await tx.get(ref));
    const leaves = diffPaths(before, after);
    if (leaves.length) tx.update(ref, ...updatePairs(leaves));
  });

/** Creates the document at `ref`; rejects with Error('taken') when there is one already. */
export const createOnce = (ref: DocumentReference, data: DocumentData) =>
  runTransaction(ref.firestore, async (tx) => {
    if ((await tx.get(ref)).exists()) throw new Error('taken');
    tx.set(ref, data);
  });

/**
 * Deletes the document at `ref` only if what is stored still passes `blank`: a tab that opened it blank may be leaving after another tab
 * filled it in. A document that is gone, or that `blank` can't read (it throws), is left alone.
 * shortcut: a transaction needs the server, so a blank sheet left while offline stays as a stray card; sweep strays from the game page if they pile up.
 */
export const deleteIfBlank = (ref: DocumentReference, blank: (data: DocumentData) => boolean) =>
  runTransaction(ref.firestore, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    try {
      if (!blank(snap.data())) return;
    } catch {
      return;
    }
    tx.delete(ref);
  });

/**
 * Live view of one document. Offline, one this browser never opened is "missing" only because the cache is empty, so that is not
 * reported until the server confirms it. A snapshot that only says the server caught up is not reported either.
 */
export const watchDoc = (ref: DocumentReference, ok: (snap: DocumentSnapshot) => void, bad: (e: Error) => void) => {
  let last: string | undefined; // the data last reported, '' for a missing document
  return onSnapshot(
    ref,
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.exists() && snap.metadata.fromCache && !last) return;
      const now = snap.exists() ? JSON.stringify(snap.data()) : '';
      if (now === last) return;
      last = now;
      ok(snap);
    },
    bad,
  );
};

/** Live view of the 50 newest documents (by `createdAt`), newest first; one still being sent counts as created now. */
export const watchNewest = <T>(
  col: CollectionReference,
  read: (id: string, data: DocumentData) => T,
  ok: (list: T[]) => void,
  bad: (e: Error) => void,
) =>
  onSnapshot(
    query(col, orderBy('createdAt', 'desc'), limit(50)),
    (snap) => ok(snap.docs.map((d) => read(d.id, d.data({ serverTimestamps: 'estimate' })))),
    bad,
  );

/**
 * The next 50 documents older than `before` (by `createdAt`), newest first, read from the server. `before` has the type the documents store:
 * a number, or a Timestamp for a time the server set.
 */
export const readOlder = async <T>(col: CollectionReference, before: unknown, read: (id: string, data: DocumentData) => T) =>
  (await getDocsFromServer(query(col, orderBy('createdAt', 'desc'), startAfter(before), limit(50)))).docs.map((d) => read(d.id, d.data()));

/** Live view of every document, oldest first (by `createdAt`). */
export const watchAll = <T>(
  col: CollectionReference,
  read: (id: string, data: DocumentData) => T,
  ok: (list: T[]) => void,
  bad: (e: Error) => void,
  by = 'createdAt',
) => onSnapshot(query(col, orderBy(by)), (snap) => ok(snap.docs.map((d) => read(d.id, d.data()))), bad);

/** The stored sheet doesn't match the shape the app reads, so reloading won't help. */
export class DamagedSheet extends Error {}

/** A document ID from a backup file, if it is a plain one. A hand-edited ID with a slash would point at another path. */
export const backupId = (d: DocumentData): string | undefined =>
  typeof d['id'] === 'string' && /^[\w-]{1,100}$/.test(d['id']) && !/^__.*__$/.test(d['id']) ? d['id'] : undefined;

/**
 * Calls `onRemote(remote, base)` when the document holds something other than what this tab last read or wrote under `key`: someone
 * else saved it (the Discord bot, another device). The caller merges. Own writes still in flight are skipped. `read` throws for what cannot be read, and then the screen stays as it is.
 */
export function watchSaved<T>(
  saver: ReturnType<typeof createSaver>,
  ref: DocumentReference,
  key: string,
  read: (snap: DocumentSnapshot) => T,
  onRemote: (remote: T, base: T) => void,
  sets: string[] = [],
) {
  /** The order of a set says nothing: the server appends what this tab adds again. */
  const isNews = (base: T, remote: T) => {
    const sameSet = ([path]: Change) => {
      const { add, remove } = setDelta(at(base, path), at(remote, path));
      return sets.includes(path.join('.')) && !add.length && !remove.length;
    };
    return !diffPaths(base, remote).every(sameSet);
  };
  return onSnapshot(
    ref,
    // Also report the acknowledgement of a write: a change from someone else can arrive while this tab's write is in flight.
    { includeMetadataChanges: true },
    (snap) => {
      const base = saver.base(key) as T | undefined;
      if (snap.metadata.hasPendingWrites) saver.left(key);
      // Before the local copy has a write, the answer to an older one looks like news. The answer to the new write brings all that is new.
      if (snap.metadata.hasPendingWrites || saver.isLeaving(key)) return;
      if (!snap.exists() || base === undefined) return; // not loaded yet
      let remote: T;
      try {
        remote = read(snap);
      } catch {
        return;
      }
      if (base && !isNews(base, remote)) return; // key order doesn't matter
      saver.read(key, remote);
      onRemote(remote, base);
    },
    () => {},
  ); // offline or denied: the page keeps working from its own state
}

interface SheetStore<T> {
  /** A game's sheets of one kind (its characters, say), and one of them. The app owns every path. */
  collection: (gameId: string) => CollectionReference;
  ref: (gameId: string, id: string) => DocumentReference;
  /** Throws for data that is not a sheet. */
  parse: (raw: unknown) => T;
  /** Fields copied beside the sheet for the game page's list, so it never has to parse a whole sheet. */
  summary: (sheet: T) => DocumentData;
  /** The key the sheet is stored under, beside its summary. Absent: the sheet is the document itself. */
  field?: string | undefined;
  /** Dot paths, below the sheet, of arrays that other writers also add to: saved and merged as additions and removals. */
  sets?: string[];
  /** How a save of someone else goes into the open sheet. Absent: `mergeRemote`. `base` is what this tab last read or wrote. */
  merge?: (base: T, local: T, remote: T) => T;
}

/**
 * Creates, loads and saves the sheets a game keeps as `{ ...summary, [field]: sheet, createdAt, updatedAt }`, one document each.
 * An open sheet takes in another writer's saves only where the app calls `watch`. The shared record page of `packages/app` always does.
 */
export function sheetStore<T>({
  collection,
  ref,
  parse,
  summary,
  field,
  sets,
  merge = (base, local, remote) => mergeRemote(base, local, remote, sets),
}: SheetStore<T>) {
  const saver = createSaver();
  const slot = (g: string, id: string) => `${g}/${id}`;
  const put = (sheet: T): DocumentData => ({ ...summary(sheet), ...(field ? { [field]: sheet } : sheet) });
  const take = (d: DocumentData) => parse(field ? d[field] : d);
  return {
    // The write is not awaited: the promise only settles once the server acknowledges it, which never happens offline. The character
    // page reads it back from the local cache. `onRejected` hears of a write that the rules refuse.
    create: (g: string, sheet: T, onRejected: (error: unknown) => void = console.error) => {
      const created = doc(collection(g));
      const now = Date.now();
      setDoc(created, { ...put(sheet), createdAt: now, updatedAt: now }).catch(onRejected);
      return created.id;
    },
    /** Sends only the leaves this tab changed. */
    save: (g: string, id: string, sheet: T) => {
      const base = saver.base(slot(g, id));
      // Else a tab that only took in someone else's save would write the summary and time again.
      if (base !== undefined && !diffPaths(base, sheet).length) return Promise.resolve();
      return saver.save(ref(g, id), slot(g, id), sheet, {
        prefix: field ? [field] : [],
        ...(sets && { sets }),
        extra: { ...summary(sheet), updatedAt: Date.now() },
      });
    },
    /** One read, not a subscription: the open page is the source of truth while editing, so a snapshot echo can't clobber typing. */
    load: async (g: string, id: string): Promise<T | null> => {
      const snap = await getDoc(ref(g, id));
      if (!snap.exists()) return null;
      let sheet: T;
      try {
        sheet = take(snap.data());
      } catch {
        throw new DamagedSheet();
      }
      saver.read(slot(g, id), sheet);
      return sheet;
    },
    /** Calls `onRemote(remote, merge)` when someone else saves the sheet; `merge` puts their changes into the open one (see watchSaved). */
    watch: (g: string, id: string, onRemote: (remote: T, merge: (local: T) => T) => void) =>
      watchSaved(
        saver,
        ref(g, id),
        slot(g, id),
        (snap) => parse(field ? snap.get(field) : snap.data()),
        (remote, base) => onRemote(remote, (local) => merge(base, local, remote)),
        sets,
      ),
    /** A character document from a game backup, made again from its sheet. Keeps the ID, so addCharacters can skip one the game already has. Throws for a sheet the app cannot read. */
    fromBackup: (d: DocumentData) => {
      // shortcut: one sheet the app cannot read refuses the whole file; skip and count such sheets if a backup ever holds one.
      const sheet = take(d);
      const now = Date.now();
      return { id: backupId(d), data: { ...put(sheet), createdAt: now, updatedAt: now } };
    },
    /** Deletes the sheet only if what is stored still passes `blank` (see deleteIfBlank). */
    deleteIfBlank: (g: string, id: string, blank: (sheet: T) => boolean) => deleteIfBlank(ref(g, id), (d) => blank(take(d))),
  };
}

/** The roll every character sheet logs for the whole table to see. */
export interface Roll {
  characterId: string;
  characterName: string;
  label: string;
  /** The log line, so the table sees how the total came about. */ detail: string;
  total: number;
}
export type RollDoc = Roll & { id: string; createdAt: number };

/** Bump it when the game document's shape changes; the rules only check that it is a number. */
const SCHEMA_VERSION = 1;

/** The fields of a new game document, for `createGame` and for admin seeds, so the two never differ. */
export const newGame = () => ({ createdAt: Date.now(), schemaVersion: SCHEMA_VERSION });

interface GameStore<Card, R> {
  /** The game document, its characters, one of them, and its roll log. The app owns every path. */
  game: (gameId: string) => DocumentReference;
  characters: (gameId: string) => CollectionReference;
  character: (gameId: string, id: string) => DocumentReference;
  rolls: (gameId: string) => CollectionReference;
  /** The summary fields the game page lists, read from a character document. */
  toCard: (id: string, d: DocumentData) => Card;
  /** The app's name in a backup file, so another app's file is refused. */
  app: string;
  /** Reads a line of an older log. Absent: `toRoll`. */
  readRoll?: ((id: string, d: DocumentData) => R & { id: string; createdAt: number }) | undefined;
}

/** A game backup file: every character document with its ID, and the roll log oldest first. Only the characters are restored. */
export interface Backup {
  app: string;
  gameId: string;
  exportedAt: number;
  characters: DocumentData[];
  rolls: DocumentData[];
}

/** The character documents in a backup file of `app`. Throws for another app's file, a file that is not a backup, or one with no characters. */
export function readBackup(raw: unknown, app: string, gameId: string): DocumentData[] {
  const b = raw as Partial<Backup> | null;
  if (b?.app !== app || !Array.isArray(b.characters) || !b.characters.length) throw new Error('not a backup of this app');
  if (!b.characters.every((c) => c !== null && typeof c === 'object' && !Array.isArray(c))) throw new Error('damaged backup');
  // Only a game's own backup keeps its IDs: the duplicate check is for restoring a game, and two games never share a character ID.
  return b.gameId === gameId ? b.characters : b.characters.map(({ id: _id, ...c }) => c);
}

/**
 * A roll-log document as the app reads it, with its time in milliseconds.
 * Firestore sorts every number before every Timestamp, so a log that mixes them still reads oldest first.
 * shortcut: delta-green's older rolls hold a number, newer ones a Timestamp; drop the number branch once no game holds one.
 */
export const toRoll = <R>(id: string, d: DocumentData) =>
  ({ ...d, id, createdAt: typeof d['createdAt'] === 'number' ? d['createdAt'] : d['createdAt'].toMillis() }) as R & {
    id: string;
    createdAt: number;
  };

/** What the game page reads from the game document. */
export interface GameInfo {
  supporterUntil: number | null;
  /** Whether the game has a password. Written only by the password Functions. */
  locked: boolean;
  /** The whole document as it came. */
  stored: DocumentData;
}

/** A game, its characters and its roll log, at the paths the app gives. */
export function gameStore<Card, R extends DocumentData & { label: string } = Roll>({
  game,
  characters,
  character,
  rolls,
  toCard,
  app,
  readRoll = toRoll<R>,
}: GameStore<Card, R>) {
  type Line = R & { id: string; createdAt: number };
  // null: no such game. supporterUntil: when the game's premium ends (milliseconds), written only by the premium Functions.
  const subGame = (g: string, ok: (v: GameInfo | null) => void, bad: (e: Error) => void) =>
    watchDoc(
      game(g),
      (s) =>
        ok(
          s.exists()
            ? {
                supporterUntil: (s.data()['supporterUntil'] as number | undefined) ?? null,
                locked: s.data()['locked'] === true,
                stored: s.data(),
              }
            : null,
        ),
      bad,
    );
  const subCharacters = (g: string, ok: (v: Card[]) => void, bad: (e: Error) => void) => watchAll(characters(g), toCard, ok, bad);
  const subRolls = (g: string, ok: (v: Line[]) => void, bad: (e: Error) => void) => watchNewest(rolls(g), readRoll, ok, bad);

  return {
    /** Rejects with Error('taken') when the ID is in use. */
    createGame: (id: string) => createOnce(game(id), newGame()),
    deleteCharacter: (g: string, c: string) => deleteDoc(character(g, c)),
    /** Server time, so devices with wrong clocks still log in order. The rules of every app cap the label and the breakdown. */
    logRoll: (g: string, r: R) =>
      addDoc(rolls(g), {
        ...r,
        label: r.label.slice(0, MAX_LABEL),
        ...(typeof r['detail'] === 'string' && { detail: r['detail'].slice(0, MAX_DETAIL) }),
        createdAt: serverTimestamp(),
      }),
    subGame,
    subCharacters,
    subRolls,
    /** The 50 rolls before `before` (milliseconds), newest first. */
    // shortcut: the server stamps microseconds, so a roll in the same millisecond as the oldest one shown is skipped; page by document if that ever matters.
    olderRolls: async (g: string, before: number) => {
      const page = await readOlder(rolls(g), Timestamp.fromMillis(before), readRoll);
      // The oldest roll shown holds a number (see toRoll), so the page started again at the newest number: start after that roll.
      return page[0] && page[0].createdAt >= before ? readOlder(rolls(g), before, readRoll) : page;
    },
    /**
     * The whole game as a backup file, read from the server so an offline tab fails instead of saving only what it cached.
     * shortcut: reads every roll, fine at table size; page it or leave the rolls out if logs grow past a few thousand.
     */
    exportGame: async (g: string): Promise<Backup> => {
      const [people, log] = await Promise.all([getDocsFromServer(characters(g)), getDocsFromServer(query(rolls(g), orderBy('createdAt')))]);
      return {
        app,
        gameId: g,
        exportedAt: Date.now(),
        characters: people.docs.map((d) => ({ id: d.id, ...d.data() })),
        rolls: log.docs.map((d) => toRoll(d.id, d.data({ serverTimestamps: 'estimate' }))),
      };
    },
    /**
     * Adds characters from a backup in one transaction. One whose ID the game already has is skipped, so importing a file twice makes no
     * copies, and an existing character is never overwritten. One with no ID gets a new one. A failed import adds nothing.
     * shortcut: a transaction needs a connection and holds at most 500 writes; fine for one table's characters.
     */
    addCharacters: (g: string, list: { id?: string | undefined; data: DocumentData }[]) =>
      runTransaction(characters(g).firestore, async (tx) => {
        const targets = list.map(({ id, data }) => ({ ref: id ? character(g, id) : doc(characters(g)), known: !!id, data }));
        const taken = await Promise.all(targets.map(async (t) => t.known && (await tx.get(t.ref)).exists()));
        const fresh = targets.filter((_, i) => !taken[i]);
        for (const t of fresh) tx.set(t.ref, t.data);
        return { added: fresh.length, skipped: list.length - fresh.length };
      }),
  };
}
