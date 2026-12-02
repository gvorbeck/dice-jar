import { useCallback } from 'react';
import { useUndoToast } from '@dice-jar/browser';
import { useOptimisticField } from '@/lib/useOptimisticField';
import type { SteadingData } from '@/model';

/**
 * The labels of starting items the GM has removed, shared by Resources, Fortifications and Assets (one stored list, each section holds
 * its own copy). Undo sends the label as `restoredFixedItems`, which updateSteading subtracts: the stored list is a union and cannot shrink otherwise.
 */
export const useRemovedFixedItems = (removedFixedItems: string[], onSave: (patch: Partial<SteadingData>) => Promise<void>) => {
  const {
    value: localRemovedFixed,
    ref,
    save,
  } = useOptimisticField<string[], [restored?: string]>(removedFixedItems, (next, restored) =>
    onSave({ removedFixedItems: next, ...(restored ? { restoredFixedItems: [restored] } : {}) }),
  );
  const undoToast = useUndoToast();

  const handleRemoveFixed = useCallback(
    (label: string) => {
      if (ref.current.includes(label)) return;
      save((current) => [...current, label]);
      undoToast(`Removed ${label}`, () => save((current) => current.filter((l) => l !== label), label));
    },
    [ref, save, undoToast],
  );

  return { localRemovedFixed, handleRemoveFixed };
};
