import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  initializeApp: vi.fn(() => 'app'),
  initializeAppCheck: vi.fn(),
  initializeFirestore: vi.fn(() => 'db'),
  connectFirestoreEmulator: vi.fn(),
  onSnapshot: vi.fn(),
  setDoc: vi.fn(async () => {}),
  updateDoc: vi.fn(async () => {}),
  getDoc: vi.fn(),
  getDocsFromServer: vi.fn(),
  txSet: vi.fn(),
  txUpdate: vi.fn(),
  txDelete: vi.fn(),
  txData: undefined as unknown,
  taken: false,
  /** When set, whether the document at a path exists inside a transaction; otherwise `taken`. */
  exists: undefined as ((path: string) => boolean) | undefined,
  batchUpdate: vi.fn(),
  batchCommit: vi.fn(async () => {}),
  addDoc: vi.fn(async () => {}),
  deleteDoc: vi.fn(async () => {}),
  constraints: [] as unknown[],
}));
vi.mock('firebase/app', () => ({ initializeApp: m.initializeApp }));
vi.mock('firebase/app-check', () => ({ initializeAppCheck: m.initializeAppCheck, ReCaptchaEnterpriseProvider: class {} }));
vi.mock('firebase/firestore', () => ({
  FieldPath: class {
    segments: string[];
    constructor(...segments: string[]) {
      this.segments = segments;
    }
  },
  deleteField: () => 'DELETE',
  arrayUnion: (...v: unknown[]) => ({ union: v }),
  arrayRemove: (...v: unknown[]) => ({ remove: v }),
  writeBatch: () => ({ update: m.batchUpdate, commit: m.batchCommit }),
  initializeFirestore: m.initializeFirestore,
  connectFirestoreEmulator: m.connectFirestoreEmulator,
  persistentLocalCache: () => ({}),
  persistentMultipleTabManager: () => ({}),
  onSnapshot: m.onSnapshot,
  setDoc: m.setDoc,
  updateDoc: m.updateDoc,
  getDoc: m.getDoc,
  getDocsFromServer: m.getDocsFromServer,
  doc: (_col?: unknown, id?: string) => ({ id: id ?? 'new' }),
  addDoc: m.addDoc,
  deleteDoc: m.deleteDoc,
  serverTimestamp: () => 'NOW',
  query: (col: unknown, ...constraints: unknown[]) => {
    m.constraints = constraints;
    return col;
  },
  orderBy: (field: string, dir?: string) => ({ orderBy: field, dir }),
  limit: (n: number) => ({ limit: n }),
  startAfter: (v: unknown) => ({ startAfter: v }),
  Timestamp: { fromMillis: (ms: number) => ({ millis: ms }) },
  runTransaction: async (_db: unknown, fn: (tx: unknown) => Promise<void>) =>
    fn({
      get: async (ref: { path: string }) => ({ exists: () => (m.exists ? m.exists(ref.path) : m.taken), data: () => m.txData }),
      set: m.txSet,
      update: m.txUpdate,
      delete: m.txDelete,
    }),
}));
import { REMOVED } from '@dice-jar/diff';
import {
  createOnce,
  createSaver,
  saveGuarded,
  DamagedSheet,
  gameStore,
  initFirestore,
  readBackup,
  readOlder,
  newGame,
  sheetStore,
  watchAll,
  updatePairs,
  watchDoc,
  watchNewest,
} from './index';

const env = {
  VITE_FIREBASE_API_KEY: 'k',
  VITE_FIREBASE_AUTH_DOMAIN: 'a',
  VITE_FIREBASE_PROJECT_ID: 'p',
  VITE_FIREBASE_STORAGE_BUCKET: 's',
  VITE_FIREBASE_MESSAGING_SENDER_ID: 'm',
  VITE_FIREBASE_APP_ID: 'i',
};

const ref = {} as never;

describe('createOnce', () => {
  it('creates a document, or says the ID is taken', async () => {
    await createOnce(ref, { a: 1 });
    expect(m.txSet).toHaveBeenCalledWith(ref, { a: 1 });
    m.taken = true;
    await expect(createOnce(ref, { a: 1 })).rejects.toThrow('taken');
    m.taken = false;
  });
});

describe('saveGuarded', () => {
  const field = (...segments: string[]) => ({ segments });
  const stored = { a: 1, b: 2, order: 3 };
  beforeEach(() => {
    m.taken = true;
    m.txData = stored;
    m.txUpdate.mockClear();
  });
  afterEach(() => {
    m.taken = false;
  });

  it('writes the leaves that differ from what the transaction read', async () => {
    await saveGuarded(ref, (snap) => [snap.data(), { ...stored, b: 5 }]);
    expect(m.txUpdate).toHaveBeenCalledWith(ref, field('b'), 5);
  });

  it('writes nothing when nothing differs, and nothing when the edit refuses', async () => {
    await saveGuarded(ref, (snap) => [snap.data(), snap.data()]);
    await expect(
      saveGuarded(ref, () => {
        throw new Error('not found');
      }),
    ).rejects.toThrow('not found');
    expect(m.txUpdate).not.toHaveBeenCalled();
  });
});

describe('watchDoc', () => {
  const open = () => {
    const ok = vi.fn();
    watchDoc(ref, ok, vi.fn());
    const next = m.onSnapshot.mock.lastCall![2] as (s: unknown) => void;
    const emit = (data: unknown, fromCache = false) =>
      next({ exists: () => data !== undefined, data: () => data, metadata: { fromCache } });
    return { ok, emit };
  };

  it('waits for the server before calling a document missing', () => {
    const { ok, emit } = open();
    emit(undefined, true);
    expect(ok).not.toHaveBeenCalled();
    emit(undefined);
    expect(ok).toHaveBeenCalledTimes(1);
  });

  it('reports a cached document at once, and a deletion even while offline', () => {
    const { ok, emit } = open();
    emit({ a: 1 }, true);
    emit(undefined, true);
    expect(ok.mock.calls.map(([s]) => s.exists())).toEqual([true, false]);
  });

  it('does not report the server catching up', () => {
    const { ok, emit } = open();
    emit({ a: 1 }, true);
    emit({ a: 1 });
    expect(ok).toHaveBeenCalledTimes(1);
    emit({ a: 2 });
    expect(ok).toHaveBeenCalledTimes(2);
  });
});

it('watchNewest reads each document, estimating times the server has not set yet', () => {
  const ok = vi.fn();
  watchNewest(ref, (id, d) => `${id}:${d['t']}`, ok, vi.fn());
  const data = vi.fn(() => ({ t: 5 }));
  (m.onSnapshot.mock.lastCall![1] as (s: unknown) => void)({ docs: [{ id: 'r1', data }] });
  expect(ok).toHaveBeenCalledWith(['r1:5']);
  expect(data).toHaveBeenCalledWith({ serverTimestamps: 'estimate' });
});

describe('createSaver', () => {
  const field = (...segments: string[]) => ({ segments });
  const sheet = { name: 'Wren', hp: 4, bag: ['rope'] };

  it('sends only the leaves that changed since the last read, under the prefix, with the extra fields', async () => {
    const saver = createSaver();
    saver.read('c', sheet);
    await saver.save(ref, 'c', { ...sheet, hp: 3 }, { prefix: ['character'], extra: { updatedAt: 7 } });
    expect(m.updateDoc).toHaveBeenLastCalledWith(ref, field('character', 'hp'), 3, 'updatedAt', 7);
  });

  it('sends the whole value when this tab never read it', async () => {
    await createSaver().save(ref, 'c', sheet, { prefix: ['character'] });
    expect(m.updateDoc).toHaveBeenLastCalledWith(ref, field('character'), sheet);
  });

  it('sends an array in an extra field as one value', async () => {
    const saver = createSaver();
    saver.read('c', sheet);
    await saver.save(ref, 'c', sheet, { extra: { tags: ['a', 'b'] } });
    expect(m.updateDoc).toHaveBeenLastCalledWith(ref, 'tags', ['a', 'b']);
  });

  it('rejects a document this tab never read when there is no prefix to write it under', async () => {
    await expect(createSaver().save(ref, 'c', sheet)).rejects.toThrow('read the document first, or save under a prefix');
  });

  it('sends additions and removals of a set as array unions and removals, removals in a second update of one batch', async () => {
    const saver = createSaver();
    saver.read('c', { hp: 4, checked: ['a', 'b'] });
    m.batchUpdate.mockClear();
    await saver.save(ref, 'c', { hp: 3, checked: ['b', 'c'] }, { sets: ['checked'], extra: { updatedAt: 7 } });
    expect(m.batchUpdate.mock.calls).toEqual([
      [ref, field('checked'), { remove: ['a'] }],
      [ref, field('hp'), 3, field('checked'), { union: ['c'] }, 'updatedAt', 7],
    ]);
    expect(m.batchCommit).toHaveBeenCalledTimes(1);
  });

  it('sends a lone removal when there is nothing else to write', async () => {
    const saver = createSaver();
    saver.read('c', { checked: ['a', 'b'] });
    m.batchUpdate.mockClear();
    await saver.save(ref, 'c', { checked: ['b'] }, { sets: ['checked'] });
    expect(m.batchUpdate.mock.calls).toEqual([[ref, field('checked'), { remove: ['a'] }]]);
  });

  it('sets the stamp field only on a save that changes something, and never deletes it when the value lacks it', async () => {
    const saver = createSaver();
    saver.read('c', { a: 1, updatedAt: 5 });
    m.updateDoc.mockClear();
    await saver.save(ref, 'c', { a: 1, updatedAt: 5 }, { stamp: 'updatedAt' });
    await saver.save(ref, 'c', { a: 1 }, { stamp: 'updatedAt' });
    expect(m.updateDoc).not.toHaveBeenCalled();
    await saver.save(ref, 'c', { a: 2 }, { stamp: 'updatedAt' });
    expect(m.updateDoc).toHaveBeenLastCalledWith(ref, field('a'), 2, 'updatedAt', expect.any(Number));
  });

  it('gives the changed leaves to onChange, and not when nothing changed', async () => {
    const saver = createSaver();
    const onChange = vi.fn();
    saver.read('c', sheet);
    await saver.save(ref, 'c', sheet, { extra: { updatedAt: 1 }, onChange });
    expect(onChange).not.toHaveBeenCalled();
    await saver.save(ref, 'c', { ...sheet, hp: 3 }, { onChange });
    expect(onChange).toHaveBeenCalledWith([[['hp'], 3]]);
  });

  it('writes nothing when no leaf changed and there is nothing extra', async () => {
    const saver = createSaver();
    saver.read('c', sheet);
    m.updateDoc.mockClear();
    await saver.save(ref, 'c', sheet);
    expect(m.updateDoc).not.toHaveBeenCalled();
  });

  it('counts a write still waiting for the server as sent, so offline edits queue one after the other', () => {
    const saver = createSaver();
    saver.read('c', sheet);
    m.updateDoc.mockReturnValueOnce(new Promise(() => {})); // offline: never acknowledged
    void saver.save(ref, 'c', { ...sheet, hp: 3 });
    void saver.save(ref, 'c', { ...sheet, hp: 3, name: 'Fern' });
    expect(m.updateDoc).toHaveBeenLastCalledWith(ref, field('name'), 'Fern');
  });

  it('rejects when the server rejects the write, and sends those leaves again with the next save', async () => {
    const saver = createSaver();
    saver.read('c', sheet);
    m.updateDoc.mockRejectedValueOnce(new Error('denied'));
    await expect(saver.save(ref, 'c', { ...sheet, hp: 3 })).rejects.toThrow('denied');
    await saver.save(ref, 'c', { ...sheet, hp: 3 });
    expect(m.updateDoc).toHaveBeenLastCalledWith(ref, field('hp'), 3);
  });
});

describe('saveDoc', () => {
  const field = (...segments: string[]) => ({ segments });

  it('writes a document this tab never read whole, stamped', async () => {
    m.getDoc.mockClear();
    await createSaver().saveDoc(ref, 'new', { a: 1 });
    expect(m.setDoc).toHaveBeenLastCalledWith(ref, { a: 1, updatedAt: expect.any(Number) });
    expect(m.getDoc).not.toHaveBeenCalled();
  });

  it('sends only what changed once the document was read', async () => {
    const saver = createSaver();
    saver.read('c', { a: 1, b: 1 });
    await saver.saveDoc(ref, 'c', { a: 1, b: 2 });
    expect(m.updateDoc).toHaveBeenLastCalledWith(ref, field('b'), 2, 'updatedAt', expect.any(Number));
  });

  it('reads a document that may exist first, and sends only what changed', async () => {
    m.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ a: 1, b: 2 }) });
    m.setDoc.mockClear();
    await createSaver().saveDoc(ref, 'named', { a: 1, b: 3 }, true);
    expect(m.setDoc).not.toHaveBeenCalled();
    expect(m.updateDoc).toHaveBeenLastCalledWith(ref, field('b'), 3, 'updatedAt', expect.any(Number));
  });

  it('writes a named document whole when it does not exist yet', async () => {
    m.getDoc.mockResolvedValueOnce({ exists: () => false });
    await createSaver().saveDoc(ref, 'named-new', { a: 1 }, true);
    expect(m.setDoc).toHaveBeenLastCalledWith(ref, { a: 1, updatedAt: expect.any(Number) });
  });

  it('sends both changes again when two overlapping saves are refused', async () => {
    const saver = createSaver();
    saver.read('c', { a: 1, b: 1 });
    const refusals: ((e: Error) => void)[] = [];
    m.updateDoc.mockImplementation(() => new Promise((_ok, bad) => void refusals.push(bad)));
    const first = saver.saveDoc(ref, 'c', { a: 2, b: 1 });
    const second = saver.saveDoc(ref, 'c', { a: 2, b: 2 });
    await Promise.resolve();
    refusals.forEach((refuse) => refuse(new Error('denied')));
    await Promise.allSettled([first, second]);
    m.updateDoc.mockReset().mockImplementation(async () => {});
    await saver.saveDoc(ref, 'c', { a: 2, b: 2 });
    expect(m.updateDoc).toHaveBeenLastCalledWith(ref, field('a'), 2, field('b'), 2, 'updatedAt', expect.any(Number));
  });
});

describe('sheetStore', () => {
  type Sheet = { name: string; hp: number };
  const parts = {
    collection: () => ref,
    ref: () => ref,
    parse: (raw: unknown) => {
      if (!raw) throw new Error('not a sheet');
      return raw as Sheet;
    },
    summary: (s: Sheet) => ({ name: s.name }),
    field: 'sheet',
  };
  const store = sheetStore<Sheet>(parts);

  it('creates a sheet under the key the app gives, with its summary beside it, and gives its ID at once', () => {
    expect(store.create('g', { name: 'Wren', hp: 1 })).toBe('new');
    expect(m.setDoc).toHaveBeenCalledWith(
      { id: 'new' },
      { name: 'Wren', sheet: { name: 'Wren', hp: 1 }, createdAt: expect.any(Number), updatedAt: expect.any(Number) },
    );
  });

  it('reports a new sheet that the rules refuse', async () => {
    const no = new Error('denied');
    m.setDoc.mockRejectedValueOnce(no);
    const onRejected = vi.fn();
    store.create('g', { name: 'Wren', hp: 1 }, onRejected);
    await vi.waitFor(() => expect(onRejected).toHaveBeenCalledWith(no));
  });

  it('loads a sheet, then saves only what changed', async () => {
    m.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ sheet: { name: 'Wren', hp: 4 } }) });
    expect(await store.load('g', 'c')).toEqual({ name: 'Wren', hp: 4 });
    await store.save('g', 'c', { name: 'Wren', hp: 3 });
    expect(m.updateDoc).toHaveBeenLastCalledWith(ref, { segments: ['sheet', 'hp'] }, 3, 'name', 'Wren', 'updatedAt', expect.any(Number));
  });

  it('is null for a sheet that is not there, and DamagedSheet for one that cannot be read', async () => {
    m.getDoc.mockResolvedValueOnce({ exists: () => false });
    expect(await store.load('g', 'none')).toBeNull();
    m.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({}) });
    await expect(store.load('g', 'bad')).rejects.toBeInstanceOf(DamagedSheet);
  });

  it('turns a backed-up character document into a fresh one with the same ID, its summary made again from the sheet', () => {
    expect(store.fromBackup({ id: 'c1', name: 'Old', sheet: { name: 'Wren', hp: 2 }, createdAt: 1 })).toEqual({
      id: 'c1',
      data: { name: 'Wren', sheet: { name: 'Wren', hp: 2 }, createdAt: expect.any(Number), updatedAt: expect.any(Number) },
    });
  });

  it('drops an ID that is not a plain Firestore ID, so the character gets a new one', () => {
    expect(store.fromBackup({ id: 'a/b', sheet: { name: 'Wren', hp: 2 } }).id).toBeUndefined();
    expect(store.fromBackup({ id: '__x__', sheet: { name: 'Wren', hp: 2 } }).id).toBeUndefined(); // Firestore reserves __x__ IDs
    expect(store.fromBackup({ sheet: { name: 'Wren', hp: 2 } }).id).toBeUndefined();
  });

  it('throws for a backed-up document whose sheet the app cannot read', () => {
    expect(() => store.fromBackup({ id: 'c1' })).toThrow();
  });

  it('keeps a sheet with no key of its own as the document itself, beside its summary', async () => {
    const { field: _field, ...whole } = parts;
    const plain = sheetStore<Sheet>(whole);
    plain.create('g', { name: 'Wren', hp: 1 });
    const made = { name: 'Wren', hp: 1, createdAt: expect.any(Number), updatedAt: expect.any(Number) };
    expect(m.setDoc).toHaveBeenLastCalledWith({ id: 'new' }, made);
    expect(plain.fromBackup({ id: 'c1', name: 'Wren', hp: 1 })).toMatchObject({ id: 'c1', data: { name: 'Wren', hp: 1 } });
    m.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ name: 'Wren', hp: 4 }) });
    expect(await plain.load('g', 'c')).toEqual({ name: 'Wren', hp: 4 });
    await plain.save('g', 'c', { name: 'Wren', hp: 3 });
    expect(m.updateDoc).toHaveBeenLastCalledWith(ref, { segments: ['hp'] }, 3, 'name', 'Wren', 'updatedAt', expect.any(Number));
  });

  it('writes nothing for a sheet that is as the server has it, such as one that just took in a remote save', async () => {
    m.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ sheet: { name: 'Wren', hp: 4 } }) });
    await store.load('g', 'same');
    m.updateDoc.mockClear();
    await store.save('g', 'same', { hp: 4, name: 'Wren' });
    expect(m.updateDoc).not.toHaveBeenCalled();
  });

  it('hands over what someone else saved, with a merge that keeps what this tab changed', async () => {
    m.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ sheet: { name: 'Wren', hp: 4 } }) });
    await store.load('g', 'w');
    const onRemote = vi.fn();
    store.watch('g', 'w', onRemote);
    // The acknowledgement of this tab's write changes metadata only, so without this a change that came with it is never seen.
    expect(m.onSnapshot.mock.lastCall![1]).toEqual({ includeMetadataChanges: true });
    const next = m.onSnapshot.mock.lastCall![2] as (s: unknown) => void;
    const snap = (sheet: unknown, hasPendingWrites = false) => ({
      exists: () => true,
      metadata: { hasPendingWrites },
      get: () => sheet,
    });
    next(snap({ hp: 4, name: 'Wren' })); // nothing new
    next(snap({ name: 'Wren', hp: 1 }, true)); // this tab's own write
    next(snap(null)); // unreadable
    next({ exists: () => false, metadata: {} });
    expect(onRemote).not.toHaveBeenCalled();
    next(snap({ name: 'Wren', hp: 1 }));
    const [remote, merge] = onRemote.mock.calls[0]! as [Sheet, (local: Sheet) => Sheet];
    expect(remote).toEqual({ name: 'Wren', hp: 1 });
    expect(merge({ name: 'Robin', hp: 4 })).toEqual({ name: 'Robin', hp: 1 });
    await store.save('g', 'w', { name: 'Robin', hp: 1 });
    expect(m.updateDoc).toHaveBeenLastCalledWith(
      ref,
      { segments: ['sheet', 'name'] },
      'Robin',
      'name',
      'Robin',
      'updatedAt',
      expect.any(Number),
    );
  });

  it('does not take the answer to an older save for news while the newer save is not in the local copy yet', async () => {
    m.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ sheet: { name: 'Wren', hp: 4 } }) });
    await store.load('g', 'late');
    const onRemote = vi.fn();
    store.watch('g', 'late', onRemote);
    const next = m.onSnapshot.mock.lastCall![2] as (s: unknown) => void;
    const hear = (hp: number, hasPendingWrites = false) =>
      next({ exists: () => true, metadata: { hasPendingWrites }, get: () => ({ name: 'Wren', hp }) });
    await store.save('g', 'late', { name: 'Wren', hp: 3 });
    m.updateDoc.mockReturnValueOnce(new Promise(() => {}));
    void store.save('g', 'late', { name: 'Wren', hp: 2 });
    hear(3); // the answer to the first save
    expect(onRemote).not.toHaveBeenCalled();
    hear(2, true); // now the local copy has the second one
    hear(1); // someone else
    expect(onRemote).toHaveBeenCalledTimes(1);
  });

  it('sends an array that others add to as additions and removals, and merges it so', async () => {
    type Marked = { name: string; checked: string[] };
    const marked = sheetStore<Marked>({ ...parts, parse: (raw) => raw as Marked, summary: () => ({}), sets: ['checked'] });
    const stored = { name: 'Wren', checked: ['Law'] };
    m.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ sheet: stored }) });
    await marked.load('g', 'm');
    m.batchUpdate.mockClear();
    await marked.save('g', 'm', { name: 'Wren', checked: ['Law', 'Swim'] });
    expect(m.batchUpdate.mock.calls).toEqual([
      [ref, { segments: ['sheet', 'checked'] }, { union: ['Swim'] }, 'updatedAt', expect.any(Number)],
    ]);
    const onRemote = vi.fn();
    marked.watch('g', 'm', onRemote);
    const next = m.onSnapshot.mock.lastCall![2] as (s: unknown) => void;
    next({ exists: () => true, metadata: {}, get: () => ({ name: 'Wren', checked: ['Law', 'Swim', 'Drive'] }) });
    const merge = onRemote.mock.calls[0]![1] as (local: Marked) => Marked;
    expect(merge({ name: 'Wren', checked: ['Swim'] })).toEqual({ name: 'Wren', checked: ['Swim', 'Drive'] });
    // The server appends what is added again, so an own write comes back in another order. Nobody else saved.
    next({ exists: () => true, metadata: {}, get: () => ({ name: 'Wren', checked: ['Drive', 'Swim', 'Law'] }) });
    expect(onRemote).toHaveBeenCalledTimes(1);
  });

  it('merges with the rule of the game when it has one', async () => {
    const rule = vi.fn(() => ({ name: 'ruled', hp: 0 }));
    const ruled = sheetStore<Sheet>({ ...parts, merge: rule });
    m.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ sheet: { name: 'Wren', hp: 4 } }) });
    await ruled.load('g', 'r');
    const onRemote = vi.fn();
    ruled.watch('g', 'r', onRemote);
    const next = m.onSnapshot.mock.lastCall![2] as (s: unknown) => void;
    next({ exists: () => true, metadata: {}, get: () => ({ name: 'Wren', hp: 1 }) });
    const merge = onRemote.mock.calls[0]![1] as (local: Sheet) => Sheet;
    expect(merge({ name: 'Bo', hp: 4 })).toEqual({ name: 'ruled', hp: 0 });
    expect(rule).toHaveBeenCalledWith({ name: 'Wren', hp: 4 }, { name: 'Bo', hp: 4 }, { name: 'Wren', hp: 1 });
  });

  describe('deleteIfBlank', () => {
    const blank = (s: Sheet) => !s.name;
    beforeEach(() => {
      m.txDelete.mockClear();
      m.taken = true;
    });
    afterEach(() => {
      m.taken = false;
      m.txData = undefined;
    });

    it('deletes a stored sheet that is still blank', async () => {
      m.txData = { sheet: { name: '', hp: 0 } };
      await store.deleteIfBlank('g', 'c', blank);
      expect(m.txDelete).toHaveBeenCalledWith(ref);
    });
    it('leaves a sheet another tab filled in, one that cannot be read, and one that is gone', async () => {
      m.txData = { sheet: { name: 'Wren', hp: 0 } };
      await store.deleteIfBlank('g', 'c', blank);
      m.txData = {};
      await store.deleteIfBlank('g', 'c', blank);
      m.taken = false;
      await store.deleteIfBlank('g', 'c', blank);
      expect(m.txDelete).not.toHaveBeenCalled();
    });
  });
});

describe('initFirestore', () => {
  beforeEach(() => vi.clearAllMocks());

  it('names every missing env var', () => {
    expect(() => initFirestore({ ...env, VITE_FIREBASE_APP_ID: '', VITE_FIREBASE_API_KEY: undefined })).toThrow(
      'VITE_FIREBASE_API_KEY, VITE_FIREBASE_APP_ID',
    );
  });

  it('maps the env onto the Firebase config and uses no emulator or App Check by default', () => {
    expect(initFirestore(env)).toEqual({ app: 'app', db: 'db' });
    expect(m.initializeApp).toHaveBeenCalledWith({
      apiKey: 'k',
      authDomain: 'a',
      projectId: 'p',
      storageBucket: 's',
      messagingSenderId: 'm',
      appId: 'i',
    });
    expect(m.connectFirestoreEmulator).not.toHaveBeenCalled();
    expect(m.initializeAppCheck).not.toHaveBeenCalled();
  });

  it('connects the emulator, and then skips App Check', () => {
    initFirestore({ ...env, VITE_FIRESTORE_EMULATOR: '127.0.0.1:8080', VITE_APPCHECK_SITE_KEY: 'site' });
    expect(m.connectFirestoreEmulator).toHaveBeenCalledWith('db', '127.0.0.1', 8080);
    expect(m.initializeAppCheck).not.toHaveBeenCalled();
  });

  it('turns App Check on when a site key is set', () => {
    initFirestore({ ...env, VITE_APPCHECK_SITE_KEY: 'site' });
    expect(m.initializeAppCheck).toHaveBeenCalledTimes(1);
  });

  it('defaults the emulator host, and registers the App Check debug token only in dev', () => {
    initFirestore({ ...env, VITE_FIRESTORE_EMULATOR: ':8080', DEV: true, VITE_APPCHECK_DEBUG_TOKEN: 'tok' });
    expect(m.connectFirestoreEmulator).toHaveBeenCalledWith('db', 'localhost', 8080);
    expect((globalThis as unknown as Record<string, unknown>)['FIREBASE_APPCHECK_DEBUG_TOKEN']).toBe('tok');
  });
});

describe('updatePairs', () => {
  it('turns changes into field/value pairs under the prefix, with removals as deletes', () => {
    const pairs = updatePairs(
      [
        [['a', 'b'], 1],
        [['c'], REMOVED],
      ],
      ['live'],
    );
    expect(pairs).toEqual([{ segments: ['live', 'a', 'b'] }, 1, { segments: ['live', 'c'] }, 'DELETE']);
  });
});

describe('newGame', () => {
  it('makes the fields of a new game: the time now and the schema version', () => {
    expect(newGame()).toEqual({ createdAt: expect.any(Number), schemaVersion: 1 });
  });
});

describe('watchAll', () => {
  it('lists every document, oldest first, read the way the app gives', () => {
    const ok = vi.fn();
    watchAll({ path: 'app/g/ships' } as never, (id, d) => ({ id, name: d['name'] }), ok, vi.fn());
    expect(m.onSnapshot.mock.lastCall![0]).toEqual({ path: 'app/g/ships' });
    (m.onSnapshot.mock.lastCall!.at(-2) as (s: unknown) => void)({ docs: [{ id: 's1', data: () => ({ name: 'Falstaff' }) }] });
    expect(ok).toHaveBeenCalledWith([{ id: 's1', name: 'Falstaff' }]);
  });

  it('lists in the order of another field for an app that has one', () => {
    watchAll({ path: 'app/g/people' } as never, (id) => id, vi.fn(), vi.fn(), 'place');
    expect(m.constraints.at(-1)).toEqual({ orderBy: 'place' });
  });
});

it('readOlder reads the next 50 documents older than a time, from the server, newest first', async () => {
  m.getDocsFromServer.mockResolvedValueOnce({ docs: [{ id: 'r9', data: () => ({ t: 9 }) }] });
  const page = await readOlder(ref, 1234, (id, d) => `${id}:${d['t']}`);
  expect(page).toEqual(['r9:9']);
  expect(m.getDocsFromServer).toHaveBeenLastCalledWith(ref);
  expect(m.constraints).toEqual([{ orderBy: 'createdAt', dir: 'desc' }, { startAfter: 1234 }, { limit: 50 }]);
});

describe('gameStore', () => {
  type Roll = { label: string; detail?: string; total: number };
  const games = gameStore<{ id: string; name: string }, Roll>({
    game: (g) => ({ path: `app/${g}` }) as never,
    characters: (g) => ({ path: `app/${g}/people` }) as never,
    character: (g, c) => ({ path: `app/${g}/people/${c}` }) as never,
    rolls: (g) => ({ path: `app/${g}/log` }) as never,
    toCard: (id, d) => ({ id, name: d['name'] ?? '' }),
    app: 'test-app',
  });
  const listen = <T>(sub: (g: string, ok: (v: T) => void, bad: (e: Error) => void) => unknown) => {
    const ok = vi.fn();
    sub('g', ok, vi.fn());
    return { ok, next: m.onSnapshot.mock.lastCall!.at(-2) as (s: unknown) => void, target: m.onSnapshot.mock.lastCall![0] };
  };

  it('creates a game once, at the path the app gives, with its schema version', async () => {
    await games.createGame('g');
    expect(m.txSet).toHaveBeenLastCalledWith({ path: 'app/g' }, { createdAt: expect.any(Number), schemaVersion: 1 });
  });

  it('reads older rolls before a time, as the server timestamp the log stores', async () => {
    m.getDocsFromServer.mockResolvedValueOnce({ docs: [] });
    await games.olderRolls('g', 1234);
    expect(m.getDocsFromServer).toHaveBeenLastCalledWith({ path: 'app/g/log' });
    expect(m.constraints).toEqual([{ orderBy: 'createdAt', dir: 'desc' }, { startAfter: { millis: 1234 } }, { limit: 50 }]);
  });

  it('starts again from a number when the oldest roll shown is one: Firestore sorts those after every server time', async () => {
    m.getDocsFromServer.mockResolvedValueOnce({ docs: [{ id: 'r9', data: () => ({ label: 'Shown', createdAt: 1240 }) }] });
    m.getDocsFromServer.mockResolvedValueOnce({ docs: [{ id: 'r8', data: () => ({ label: 'Older', createdAt: 1200 }) }] });
    expect(await games.olderRolls('g', 1234)).toEqual([{ id: 'r8', label: 'Older', createdAt: 1200 }]);
    expect(m.constraints).toEqual([{ orderBy: 'createdAt', dir: 'desc' }, { startAfter: 1234 }, { limit: 50 }]);
  });

  it('deletes one character document', async () => {
    await games.deleteCharacter('g', 'c');
    expect(m.deleteDoc).toHaveBeenCalledWith({ path: 'app/g/people/c' });
  });

  it('logs a roll at server time, cut to the lengths every app allows', async () => {
    await games.logRoll('g', { label: 'x'.repeat(500), detail: 'y'.repeat(2000), total: 1 });
    expect(m.addDoc).toHaveBeenLastCalledWith(
      { path: 'app/g/log' },
      { label: 'x'.repeat(120), detail: 'y'.repeat(1000), total: 1, createdAt: 'NOW' },
    );
  });

  it('adds no detail to a roll that has none', async () => {
    await games.logRoll('g', { label: 'Luck', total: 3 });
    expect(m.addDoc).toHaveBeenLastCalledWith({ path: 'app/g/log' }, { label: 'Luck', total: 3, createdAt: 'NOW' });
  });

  it('gives the game with its premium date, or null when the game does not exist', () => {
    const { ok, next } = listen(games.subGame);
    next({ exists: () => true, data: () => ({ createdAt: 1 }), metadata: { fromCache: false } });
    expect(ok).toHaveBeenLastCalledWith({ supporterUntil: null, locked: false, stored: { createdAt: 1 } });
    next({ exists: () => true, data: () => ({ createdAt: 1, supporterUntil: 5, locked: true }), metadata: { fromCache: false } });
    expect(ok).toHaveBeenLastCalledWith({
      supporterUntil: 5,
      locked: true,
      stored: { createdAt: 1, supporterUntil: 5, locked: true },
    });
    next({ exists: () => false, data: () => undefined, metadata: { fromCache: false } });
    expect(ok).toHaveBeenLastCalledWith(null);
  });

  it('lists the characters as cards, oldest first', () => {
    const { ok, next, target } = listen(games.subCharacters);
    expect(target).toEqual({ path: 'app/g/people' });
    next({ docs: [{ id: 'c1', data: () => ({ name: 'Wren' }) }] });
    expect(ok).toHaveBeenCalledWith([{ id: 'c1', name: 'Wren' }]);
  });

  it('lists the newest rolls with their time in milliseconds, older numeric times included', () => {
    const { ok, next } = listen(games.subRolls);
    next({
      docs: [
        { id: 'r1', data: () => ({ label: 'Save', createdAt: { toMillis: () => 5 } }) },
        { id: 'r0', data: () => ({ label: 'Old', createdAt: 4 }) },
      ],
    });
    expect(ok).toHaveBeenCalledWith([
      { id: 'r1', label: 'Save', createdAt: 5 },
      { id: 'r0', label: 'Old', createdAt: 4 },
    ]);
  });

  it('exports every character document with its ID, and the roll log oldest first, stamped with the app', async () => {
    m.getDocsFromServer.mockImplementation(async (q: { path: string }) =>
      q.path.endsWith('/people')
        ? { docs: [{ id: 'c1', data: () => ({ name: 'Wren', sheet: {} }) }] }
        : { docs: [{ id: 'r1', data: () => ({ label: 'Save', createdAt: { toMillis: () => 5 } }) }] },
    );
    const file = await games.exportGame('g');
    expect(file).toEqual({
      app: 'test-app',
      gameId: 'g',
      exportedAt: expect.any(Number),
      characters: [{ id: 'c1', name: 'Wren', sheet: {} }],
      rolls: [{ id: 'r1', label: 'Save', createdAt: 5 }],
    });
  });

  it('adds only the characters that are not in the game yet, in one transaction, so a second import makes no copies', async () => {
    m.txSet.mockClear();
    // One transaction reads from the server and writes atomically: nothing made in between is overwritten, and a failed import adds nothing.
    m.exists = (path) => path === 'app/g/people/here';
    const added = await games.addCharacters('g', [
      { id: 'here', data: { name: 'A' } },
      { id: 'gone', data: { name: 'B' } },
      { data: { name: 'C' } },
    ]);
    m.exists = undefined;
    expect(added).toEqual({ added: 2, skipped: 1 });
    expect(m.txSet.mock.calls).toEqual([
      [{ path: 'app/g/people/gone' }, { name: 'B' }],
      [{ id: 'new' }, { name: 'C' }],
    ]);
  });
});

describe('readBackup', () => {
  it('gives the character documents of a backup from the same app', () => {
    expect(readBackup({ app: 'a', gameId: 'g', characters: [{ id: 'c1', name: 'W' }] }, 'a', 'g')).toEqual([{ id: 'c1', name: 'W' }]);
  });

  it('drops the IDs of a backup from another game, so its characters get new ones', () => {
    expect(readBackup({ app: 'a', gameId: 'other', characters: [{ id: 'c1', name: 'W' }] }, 'a', 'g')).toEqual([{ name: 'W' }]);
  });

  it('throws for a backup from another app, a file that is not a backup, or one with no characters', () => {
    expect(() => readBackup({ app: 'b', characters: [{ id: 'c1' }] }, 'a', 'g')).toThrow();
    expect(() => readBackup({ app: 'a' }, 'a', 'g')).toThrow();
    expect(() => readBackup(null, 'a', 'g')).toThrow();
    expect(() => readBackup({ app: 'a', characters: [] }, 'a', 'g')).toThrow();
    expect(() => readBackup({ app: 'a', characters: ['x'] }, 'a', 'g')).toThrow();
  });
});
