import { beforeEach, expect, it, vi } from 'vitest';
import { firestoreMockModule, firestoreStore } from '@/test/firestoreMock';

vi.mock('firebase/app', () => ({ initializeApp: () => ({}) }));
vi.mock('firebase/firestore', () => firestoreMockModule());

import { claimNotes, refreshNotes, releaseNotes, saveNotes } from './notes';
import { NOTES_CLIENT_ID, NOTES_STALE_MS } from './sharedNotes';

const other = (age: number) => ({ clientId: 'other', at: Date.now() - age });
const start = (lock: object | null) =>
  firestoreStore.setGame('games/oak', { name: '', notes: { gm: '<p>old</p>' }, notesLocks: { gm: lock } });
const game = () => firestoreStore.get('games/oak') as { notes: object; notesLocks: { gm: unknown } };

beforeEach(() => firestoreStore.reset());

it('gives the lock to one tab at a time, and takes it from a tab that is gone', async () => {
  start(null);
  expect(await claimNotes('oak', 'gm')).toBe(true);
  expect(game().notesLocks.gm).toMatchObject({ clientId: NOTES_CLIENT_ID });
  start(other(0));
  expect(await claimNotes('oak', 'gm')).toBe(false);
  start(other(NOTES_STALE_MS + 1));
  expect(await claimNotes('oak', 'gm')).toBe(true);
});

it('keeps only its own lock alive', async () => {
  start({ clientId: NOTES_CLIENT_ID, at: 1 });
  await refreshNotes('oak', 'gm');
  expect((game().notesLocks.gm as { at: number }).at).toBeGreaterThan(1);
  const lock = other(0);
  start(lock);
  await refreshNotes('oak', 'gm');
  expect(game().notesLocks.gm).toEqual(lock);
});

it('saves the last text, and drops its own lock only', async () => {
  start({ clientId: NOTES_CLIENT_ID, at: Date.now() });
  await releaseNotes('oak', 'gm', '<p>new</p>');
  expect(game()).toMatchObject({ notes: { gm: '<p>new</p>' }, notesLocks: { gm: null } });
  const lock = other(0);
  start(lock);
  await releaseNotes('oak', 'gm', '<p>mine</p>');
  expect(game()).toMatchObject({ notes: { gm: '<p>mine</p>' }, notesLocks: { gm: lock } });
});

it('saves one note, and says when the game is gone', async () => {
  start(null);
  await saveNotes('oak', 'gm', '<p>x</p>');
  expect(game().notes).toEqual({ gm: '<p>x</p>' });
  await expect(claimNotes('gone', 'gm')).rejects.toThrow('Game not found');
  await expect(releaseNotes('gone', 'gm', '')).rejects.toThrow('Game not found');
});
