import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  initializeApp: vi.fn(() => 'app'),
  initializeAppCheck: vi.fn(),
  initializeFirestore: vi.fn(() => 'db'),
  connectFirestoreEmulator: vi.fn(),
  onSnapshot: vi.fn(),
  setDoc: vi.fn(async () => {}),
  updateDoc: vi.fn(async () => {}),
  getDoc: vi.fn(),
  txSet: vi.fn(),
  taken: false,
  batchUpdate: vi.fn(),
  batchCommit: vi.fn(async () => {}),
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
  doc: () => ({ id: 'new' }),
  query: (col: unknown) => col,
  orderBy: () => ({}),
  limit: () => ({}),
  runTransaction: async (_db: unknown, fn: (tx: unknown) => Promise<void>) =>
    fn({ get: async () => ({ exists: () => m.taken }), set: m.txSet }),
}));
import { REMOVED } from '@dice-jar/diff';
import { createOnce, createSaver, DamagedSheet, initFirestore, sheetStore, updatePairs, watchDoc, watchNewest } from './index';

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

describe('sheetStore', () => {
  type Sheet = { name: string; hp: number };
  const store = sheetStore<Sheet>({
    collection: () => ref,
    ref: () => ref,
    parse: (raw) => {
      if (!raw) throw new Error('not a sheet');
      return raw as Sheet;
    },
    summary: (s) => ({ name: s.name }),
  });

  it('creates a sheet with its summary beside it, and gives its ID at once', () => {
    expect(store.create('g', { name: 'Wren', hp: 1 })).toBe('new');
    expect(m.setDoc).toHaveBeenCalledWith(
      { id: 'new' },
      { name: 'Wren', character: { name: 'Wren', hp: 1 }, createdAt: expect.any(Number), updatedAt: expect.any(Number) },
    );
  });

  it('loads a sheet, then saves only what changed', async () => {
    m.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ character: { name: 'Wren', hp: 4 } }) });
    expect(await store.load('g', 'c')).toEqual({ name: 'Wren', hp: 4 });
    await store.save('g', 'c', { name: 'Wren', hp: 3 });
    expect(m.updateDoc).toHaveBeenLastCalledWith(
      ref,
      { segments: ['character', 'hp'] },
      3,
      'name',
      'Wren',
      'updatedAt',
      expect.any(Number),
    );
  });

  it('is null for a sheet that is not there, and DamagedSheet for one that cannot be read', async () => {
    m.getDoc.mockResolvedValueOnce({ exists: () => false });
    expect(await store.load('g', 'none')).toBeNull();
    m.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({}) });
    await expect(store.load('g', 'bad')).rejects.toBeInstanceOf(DamagedSheet);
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
