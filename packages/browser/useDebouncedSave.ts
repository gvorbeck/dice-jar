import { useRef, useCallback, useEffect, useState, useInsertionEffect, type MutableRefObject } from 'react';
import { useToastOptional } from './toast';
import { useLatest } from './useLatest';

// Shown when a write fails. An app's own save wrapper toasts this same string, so the toast dedupe collapses a failure
// reported by both paths into one; diverging the text would silently produce double toasts.
export const SAVE_ERROR_MESSAGE = "Couldn't save your changes — check your connection.";

// Shown for Firestore's `invalid-argument`, which covers both a document over the 1 MiB ceiling and a malformed value (an app
// bug); the client can't tell them apart, so the wording stays neutral rather than sending the player to delete content.
export const INVALID_WRITE_MESSAGE =
  "Couldn't save that change — the game may have grown too large, or something went wrong on our end. Try again, and if it keeps happening, trim some content (long notes, unused characters) or report it at github.com/gvorbeck/dice-jar/issues.";

interface UseDebouncedSaveReturn<T> {
  onChange: (value: T) => void;
  flush: (value: T) => Promise<void>;
  isPending: boolean;
  isPendingRef: MutableRefObject<boolean>;
  // Tell the hook the authoritative remote value. If it differs from what this
  // client last saved, the dedupe key is cleared so re-submitting the old value
  // is no longer skipped. See noteRemoteValue below.
  noteRemoteValue: (value: T) => void;
}

// One automatic retry per failed value, delayed long enough for a transient
// connection blip to clear.
const RETRY_DELAY_MS = 4000;

// Firestore's `invalid-argument` code covers both an over-size doc and a malformed value (an
// app bug); see INVALID_WRITE_MESSAGE for why this doesn't try to tell them apart.
const isInvalidWrite = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'invalid-argument';

export const useDebouncedSave = <T>(
  onSave: (value: T) => Promise<void>,
  delay = 1500,
  // Overrides the default error toast for callers that surface failures themselves.
  onError?: (error: unknown) => void,
  // Fires with the value once it is known persisted (a successful write, or a
  // dedup against an already-saved value). Lets callers release per-field
  // ownership so stale local state can't ride along on a later multi-field save.
  onSuccess?: (value: T) => void,
  // For values that hold many fields: adds a failed value to the one that replaces it, so no field is lost.
  merge?: (failed: T, next: T) => T,
): UseDebouncedSaveReturn<T> => {
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<string | null>(null);
  // Saves run strictly one at a time on this chain — concurrent writes can
  // commit out of order on the server, letting an older value win.
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const activeSavesRef = useRef(0);
  const failedKeyRef = useRef<string | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Number of the newest save() call: a failed save only retries while nothing newer has been handed in.
  const latestSaveRef = useRef(0);
  // The value waiting on the debounce timer, so unmount/pagehide can flush it
  // instead of silently discarding it.
  const queuedRef = useRef<{ value: T } | null>(null);
  // The newest value whose write failed, so unmount/pagehide can send it again once the one automatic retry is spent.
  const failedRef = useRef<{ value: T } | null>(null);
  const onSaveRef = useLatest(onSave);
  const onErrorRef = useLatest(onError);
  const onSuccessRef = useLatest(onSuccess);
  const mergeRef = useLatest(merge);

  const addToast = useToastOptional()?.addToast;

  const [isPending, setIsPending] = useState(false);
  const isPendingRef = useRef(false);

  const setPending = useCallback((value: boolean) => {
    isPendingRef.current = value;
    setIsPending(value);
  }, []);

  // Lets the retry timer call the latest save without a circular useCallback dependency.
  const saveRef = useRef<(value: T) => Promise<void>>(() => Promise.resolve());

  const save = useCallback(
    (next: T): Promise<void> => {
      queuedRef.current = null;
      // Any new save supersedes a scheduled retry — its payload reflects newer state.
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      activeSavesRef.current += 1;
      latestSaveRef.current += 1;
      const mine = latestSaveRef.current;
      const run = chainRef.current
        .then(async () => {
          // Read here, after the earlier save on the chain has settled.
          const older = failedRef.current;
          const value = older && mergeRef.current ? mergeRef.current(older.value, next) : next;
          const key = JSON.stringify(value);
          // Already persisted — skip the write, but still report success so callers
          // can release ownership of fields a redundant flush re-submitted.
          if (key === lastSavedRef.current) {
            // The player went back to the saved value, so an older failed one must not be sent.
            failedRef.current = null;
            failedKeyRef.current = null;
            onSuccessRef.current?.(value);
            return;
          }
          try {
            await onSaveRef.current(value);
            // Only mark saved on success — after a failure, the next flush/change
            // must not be deduped away, or the edit is lost for good.
            lastSavedRef.current = key;
            failedRef.current = null;
            onSuccessRef.current?.(value);
            if (failedKeyRef.current !== null) {
              failedKeyRef.current = null;
              if (!onErrorRef.current) addToast?.('Changes saved.', 'success');
            }
          } catch (error) {
            const isFirstFailure = failedKeyRef.current !== key;
            failedKeyRef.current = key;
            if (mine === latestSaveRef.current || mergeRef.current) failedRef.current = { value };
            if (onErrorRef.current) onErrorRef.current(error);
            // invalid-argument gets its own line; every other failure uses the generic message. Both
            // strings match the ones an app's own save wrapper emits, so the toast dedupe collapses the
            // two paths to one.
            else addToast?.(isInvalidWrite(error) ? INVALID_WRITE_MESSAGE : SAVE_ERROR_MESSAGE, 'error');
            if (isFirstFailure && mine === latestSaveRef.current) {
              retryTimerRef.current = setTimeout(() => {
                void saveRef.current(value);
              }, RETRY_DELAY_MS);
            }
          }
        })
        .finally(() => {
          activeSavesRef.current -= 1;
          // A newer edit may already be queued on the debounce timer, not yet handed
          // to save() — pending must stay true through it, or useFirestoreSync will
          // apply a stale echo of the write that just resolved and clobber it.
          if (activeSavesRef.current === 0 && queuedRef.current === null) setPending(false);
        });
      chainRef.current = run;
      return run;
    },
    [setPending, addToast, onErrorRef, onSaveRef, onSuccessRef, mergeRef],
  );
  // Mirror the latest `save` into a ref so the retry timer can call it without a
  // circular useCallback dependency. Written in an insertion effect (not during
  // render) to satisfy react-hooks/refs; the retry timer only fires post-commit.
  useInsertionEffect(() => {
    saveRef.current = save;
  });

  // Called by consumers when a fresh remote value arrives. The dedupe check in
  // `save` skips any write whose serialized value equals `lastSavedRef` — correct
  // while we're the only writer, but if another client changed the field after
  // our last save, the server no longer holds our value. Re-typing that value
  // would then be silently skipped and the field would snap back to the remote
  // one on the next echo. Clearing `lastSavedRef` once we see the remote diverge
  // lets that legitimate revert write go through.
  const noteRemoteValue = useCallback((value: T) => {
    if (JSON.stringify(value) !== lastSavedRef.current) lastSavedRef.current = null;
    // The screen now follows the server, so a failed older edit must not be sent over it later.
    failedRef.current = null;
  }, []);

  const onChange = useCallback(
    (value: T) => {
      if (JSON.stringify(value) !== lastSavedRef.current) setPending(true);
      queuedRef.current = { value };
      // The retry of an older value would take this one off the queue, and a closed page would lose it.
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => save(value), delay);
    },
    [save, delay, setPending],
  );

  const flush = useCallback(
    (value: T) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (JSON.stringify(value) !== lastSavedRef.current) setPending(true);
      return save(value);
    },
    [save, setPending],
  );

  // Flush a queued save when the component unmounts or the page is hidden
  // (tab close, mobile app-switch) — timers don't survive either, so without
  // this the edit is dropped. A value whose write failed is sent again too.
  useEffect(() => {
    const flushQueued = () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      const unsaved = queuedRef.current ?? failedRef.current;
      if (unsaved) void save(unsaved.value);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flushQueued();
    };
    window.addEventListener('pagehide', flushQueued);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', flushQueued);
      document.removeEventListener('visibilitychange', handleVisibility);
      flushQueued();
    };
  }, [save]);

  return { onChange, flush, isPending, isPendingRef, noteRemoteValue };
};
