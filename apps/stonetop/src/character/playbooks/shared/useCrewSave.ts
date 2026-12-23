import { useRef, useCallback, useEffect, useState } from 'react';
import { useLatest, useToastOptional } from '@dice-jar/browser';
import { featurePatch } from '@/lib/resolvePlaybookFeatures';
import type { CharacterData } from '@/model';

type Patch = Parameters<typeof featurePatch>[1];

export const useCrewSave = (data: CharacterData | undefined, onSave: (data: Partial<CharacterData>) => Promise<void>) => {
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSaveRef = useLatest(onSave);
  const dataRef = useLatest(data);
  // Tracks whether a write is in flight (debounce timer set or an immediate/flush
  // save not yet resolved) so callers can gate their Firestore-snapshot sync
  // effect and avoid clobbering optimistic local state with our own echo.
  const pendingRef = useRef(false);
  // Bumped whenever a save resolves, to force consumers' sync effects to
  // re-run and pick up a remote snapshot that arrived (and was skipped)
  // while the save was pending — otherwise that snapshot would never be
  // applied until some unrelated data change.
  const [resolvedTick, setResolvedTick] = useState(0);
  const isMountedRef = useRef(true);
  const addToast = useToastOptional()?.addToast;
  const failed = useCallback(() => {
    addToast?.('Failed to save.', 'error');
  }, [addToast]);
  const clearPending = useCallback(() => {
    pendingRef.current = false;
    if (isMountedRef.current) setResolvedTick((t) => t + 1);
  }, []);

  // The write that waits on the timer, so that leaving the panel can still send it.
  const queuedRef = useRef<Patch | null>(null);

  const takeQueued = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = null;
    const queued = queuedRef.current;
    queuedRef.current = null;
    return queued;
  }, []);

  const write = useCallback(
    (patch: Patch) => {
      pendingRef.current = true;
      return onSaveRef.current(featurePatch(dataRef.current, patch)).finally(clearPending);
    },
    [clearPending, dataRef, onSaveRef],
  );

  const sendQueued = useCallback(() => {
    const queued = takeQueued();
    if (queued) write(queued).catch(failed);
  }, [takeQueued, write, failed]);

  // A timer dies with the panel (browser Back) or the tab (close, phone app switch).
  useEffect(() => {
    isMountedRef.current = true;
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') sendQueued();
    };
    window.addEventListener('pagehide', sendQueued);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      isMountedRef.current = false;
      window.removeEventListener('pagehide', sendQueued);
      document.removeEventListener('visibilitychange', handleVisibility);
      sendQueued();
    };
  }, [sendQueued]);

  const saveDebounced = useCallback(
    (patch: Patch) => {
      // One save waits at a time, so it carries the fields of the one it replaces.
      const waiting = takeQueued();
      pendingRef.current = true;
      queuedRef.current = { ...waiting, ...patch };
      debounceRef.current = setTimeout(sendQueued, 1000);
    },
    [takeQueued, sendQueued],
  );

  const saveImmediate = useCallback((patch: Patch) => write({ ...takeQueued(), ...patch }), [takeQueued, write]);

  // Only writes if a debounce is actually pending — if the timer already fired,
  // this is a no-op rather than a redundant duplicate write.
  const flushDebounce = useCallback(
    (patch: Patch) => {
      const waiting = takeQueued();
      return waiting ? write({ ...waiting, ...patch }).catch(failed) : Promise.resolve();
    },
    [takeQueued, write, failed],
  );

  return { saveDebounced, saveImmediate, flushDebounce, dataRef, onSaveRef, pendingRef, resolvedTick };
};
