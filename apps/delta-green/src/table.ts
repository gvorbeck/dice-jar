import { useSyncExternalStore } from 'react';

/**
 * What lies on the table and is not saved: the test that fumbled and waits for its cost, distraction (p. 44), and the typed SAN loss.
 * Every section reads it, and an undo does not take it away. `of` is the Agent that it belongs to.
 */
const clear = { of: '', fumble: '', distracted: false, loss: '0/1D4' };
let table = clear;
const listeners = new Set<() => void>();
export const setTable = (next: Partial<typeof clear>) => {
  table = { ...table, ...next };
  listeners.forEach((run) => run());
};
/** Clears the table when another Agent opens. */
export const openTable = (of: string) => table.of !== of && setTable({ ...clear, of });
export const useTable = () =>
  useSyncExternalStore(
    (run) => (listeners.add(run), () => listeners.delete(run)),
    () => table,
  );
