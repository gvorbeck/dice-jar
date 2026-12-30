import { useSyncExternalStore } from 'react';

/** What lies on the table and is not saved: the test that fumbled and waits for its cost, and distraction (p. 44). Every section reads it. */
const clear = { fumble: '', distracted: false };
let table = clear;
const listeners = new Set<() => void>();
export const setTable = (next: Partial<typeof clear>) => {
  table = { ...table, ...next };
  listeners.forEach((run) => run());
};
export const clearTable = () => setTable(clear);
export const useTable = () =>
  useSyncExternalStore(
    (run) => (listeners.add(run), () => listeners.delete(run)),
    () => table,
  );
