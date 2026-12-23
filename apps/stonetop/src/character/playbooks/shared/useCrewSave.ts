import { useRef, useCallback, useEffect } from 'react';
import { useDebouncedSave, useLatest, useToastOptional } from '@dice-jar/browser';
import { featurePatch } from '@/lib/resolvePlaybookFeatures';
import type { CharacterData } from '@/model';

type Patch = Parameters<typeof featurePatch>[1];

interface Write {
  id: number;
  patch: Patch;
  // Set for an immediate write: the caller rolls its own fields back when it fails, so they are not sent again.
  done?: { keys: string[]; resolve: () => void; reject: (error: unknown) => void };
}

// A panel has many fields and one save, so a write carries the fields of the one it replaces.
const addOlder = (older: Write, next: Write): Write => ({ ...next, patch: { ...older.patch, ...next.patch } });

export const useCrewSave = (data: CharacterData | undefined, onSave: (data: Partial<CharacterData>) => Promise<void>) => {
  const onSaveRef = useLatest(onSave);
  const dataRef = useLatest(data);
  const addToast = useToastOptional()?.addToast;
  const failed = useCallback(() => {
    addToast?.('Failed to save.', 'error');
  }, [addToast]);
  const idRef = useRef(0);
  // The fields that wait on the timer.
  const waitingRef = useRef<Write | null>(null);
  // The newest write that holds each field.
  const newestRef = useRef<Record<string, number>>({});
  const saveAgainRef = useRef<(patch: Patch) => void>(() => {});

  const send = async (write: Write) => {
    if (waitingRef.current && waitingRef.current.id <= write.id) waitingRef.current = null;
    try {
      await onSaveRef.current(featurePatch(dataRef.current, write.patch));
      write.done?.resolve();
    } catch (error) {
      if (!write.done) throw error;
      write.done.reject(error);
      const { keys } = write.done;
      // Not a field that a later write holds: this older value would go over it.
      const others = Object.entries(write.patch).filter(([key]) => !keys.includes(key) && newestRef.current[key]! <= write.id);
      if (others.length) saveAgainRef.current(Object.fromEntries(others));
    }
  };
  const { onChange, flush, isPendingRef, noteRemoteValue } = useDebouncedSave<Write>(send, 1000, failed, undefined, addOlder);
  // A failed write must not be sent over a newer character from another device.
  useEffect(() => noteRemoteValue({ id: 0, patch: {} }), [data, noteRemoteValue]);

  const next = useCallback((patch: Patch): Write => {
    const id = ++idRef.current;
    for (const key of Object.keys(patch)) newestRef.current[key] = id;
    return { id, patch: { ...waitingRef.current?.patch, ...patch } };
  }, []);

  const saveDebounced = useCallback(
    (patch: Patch) => {
      waitingRef.current = next(patch);
      onChange(waitingRef.current);
    },
    [next, onChange],
  );
  useEffect(() => {
    saveAgainRef.current = saveDebounced;
  }, [saveDebounced]);

  const saveImmediate = useCallback(
    (patch: Patch) =>
      new Promise<void>((resolve, reject) => {
        const write = { ...next(patch), done: { keys: Object.keys(patch), resolve, reject } };
        waitingRef.current = null;
        void flush(write);
      }),
    [next, flush],
  );

  // Only writes if a write waits, so it never sends the same text twice.
  const flushDebounce = useCallback(
    (patch: Patch) => {
      if (!waitingRef.current) return Promise.resolve();
      const write = next(patch);
      waitingRef.current = null;
      return flush(write);
    },
    [next, flush],
  );

  return { saveDebounced, saveImmediate, flushDebounce, dataRef, onSaveRef, pendingRef: isPendingRef };
};
