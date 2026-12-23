import { useRef, useCallback, useEffect } from 'react';
import { useDebouncedSave, useLatest, useToastOptional } from '@dice-jar/browser';
import { featurePatch } from '@/lib/resolvePlaybookFeatures';
import type { CharacterData } from '@/model';

type Patch = Parameters<typeof featurePatch>[1];

interface Write {
  // The shared hook skips a value equal to the last one saved. Another device can change a field between two equal edits.
  id: number;
  patch: Patch;
  done?: { resolve: () => void; reject: (err: unknown) => void };
}

/** The shared debounced save, for panels that save several fields of one character. */
export const useCrewSave = (data: CharacterData | undefined, onSave: (data: Partial<CharacterData>) => Promise<void>) => {
  const onSaveRef = useLatest(onSave);
  const dataRef = useLatest(data);
  // The write that waits on the timer. One waits at a time, so the next one carries its fields.
  const waitingRef = useRef<Write | null>(null);
  const idRef = useRef(0);
  const addToast = useToastOptional()?.addToast;
  const failed = useCallback(() => {
    addToast?.('Failed to save.', 'error');
  }, [addToast]);

  const send = async (write: Write) => {
    if (waitingRef.current?.id === write.id) waitingRef.current = null;
    try {
      await onSaveRef.current(featurePatch(dataRef.current, write.patch));
      write.done?.resolve();
    } catch (error) {
      if (write.done) write.done.reject(error);
      else failed();
      throw error;
    }
  };
  // This hook and its callers say what failed, so the shared message stays quiet.
  const { onChange, flush, isPendingRef, noteRemoteValue } = useDebouncedSave<Write>(send, 1000, () => {});

  // A failed write is not sent again over a newer character.
  useEffect(() => noteRemoteValue({ id: 0, patch: {} }), [data, noteRemoteValue]);

  const merged = useCallback((patch: Patch) => ({ id: (idRef.current += 1), patch: { ...waitingRef.current?.patch, ...patch } }), []);

  const saveDebounced = useCallback(
    (patch: Patch) => {
      waitingRef.current = merged(patch);
      onChange(waitingRef.current);
    },
    [merged, onChange],
  );

  const saveImmediate = useCallback(
    (patch: Patch) => {
      const write = merged(patch);
      waitingRef.current = null;
      return new Promise<void>((resolve, reject) => void flush({ ...write, done: { resolve, reject } }));
    },
    [merged, flush],
  );

  // Only writes if a write waits, so it never sends the same text twice.
  const flushDebounce = useCallback(
    (patch: Patch) => (waitingRef.current ? saveImmediate(patch).catch(failed) : Promise.resolve()),
    [saveImmediate, failed],
  );

  return { saveDebounced, saveImmediate, flushDebounce, dataRef, onSaveRef, pendingRef: isPendingRef };
};
