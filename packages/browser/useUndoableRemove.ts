import { useCallback } from 'react';
import { useUndoToast } from './useUndoToast';

interface Removal<T> {
  /** Names the row in the toast: "Removed torch". */
  label: string;
  index: number;
  item: T;
  /** Applies a change to the app's *current* list, so an undo never overwrites an edit made after the removal. */
  update: (change: (list: T[]) => T[]) => void;
}

/** Removes a list row and offers Undo, which puts the row back where it was, or at the end if the list got shorter. */
export const useUndoableRemove = () => {
  const undoToast = useUndoToast();

  return useCallback(
    <T>({ label, index, item, update }: Removal<T>) => {
      update((list) => list.filter((_, i) => i !== index));
      undoToast(`Removed ${label}`, () =>
        update((list) => {
          const at = Math.min(index, list.length);
          return [...list.slice(0, at), item, ...list.slice(at)];
        }),
      );
    },
    [undoToast],
  );
};
