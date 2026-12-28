// Stands in for src/lib/notes.ts on the draft pages: localStorage in place of the game document. Two tabs of one browser share it.
import { useMemo, useSyncExternalStore } from 'react';
import { NOTES_CLIENT_ID, NOTES_STALE_MS } from '../src/lib/sharedNotes';
import type { NotesLock } from '../src/model';

interface Store {
  notes?: Record<string, string>;
  notesLocks?: Record<string, NotesLock | null>;
}
const KEY = 'draft-notes';
const read = () => localStorage.getItem(KEY) ?? '{}';
const listeners = new Set<() => void>();

const save = async (key: string, html?: string, lock?: NotesLock | null) => {
  const { notes, notesLocks } = JSON.parse(read()) as Store;
  const next: Store = {
    notes: { ...notes, ...(html !== undefined && { [key]: html }) },
    notesLocks: { ...notesLocks, ...(lock !== undefined && { [key]: lock }) },
  };
  localStorage.setItem(KEY, JSON.stringify(next));
  for (const tell of listeners) tell();
};
const lockOf = (key: string) => (JSON.parse(read()) as Store).notesLocks?.[key];

export const saveNotes = (_: string, key: string, html: string) => save(key, html);
export const claimNotes = async (_: string, key: string) => {
  const lock = lockOf(key);
  if (lock && lock.clientId !== NOTES_CLIENT_ID && Date.now() - lock.at < NOTES_STALE_MS) return false;
  await save(key, undefined, { clientId: NOTES_CLIENT_ID, at: Date.now() });
  return true;
};
export const refreshNotes = async (_: string, key: string) => {
  if (lockOf(key)?.clientId === NOTES_CLIENT_ID) await save(key, undefined, { clientId: NOTES_CLIENT_ID, at: Date.now() });
};
export const releaseNotes = (_: string, key: string, html: string) =>
  save(key, html, lockOf(key)?.clientId === NOTES_CLIENT_ID ? null : undefined);

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  window.addEventListener('storage', tell); // another tab
  return () => {
    listeners.delete(tell);
    window.removeEventListener('storage', tell);
  };
};
export const useNotes = (): Store => {
  const text = useSyncExternalStore(subscribe, read);
  return useMemo(() => JSON.parse(text) as Store, [text]);
};
