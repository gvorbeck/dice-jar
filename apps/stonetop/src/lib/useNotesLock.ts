import { useCallback, useEffect, useRef, useState } from 'react';
import { useLatest } from '@dice-jar/browser';
import { NOTES_CLIENT_ID, NOTES_HEARTBEAT_MS, NOTES_IDLE_MS, NOTES_STALE_MS } from '@/lib/sharedNotes';
import type { NotesLock } from '@/model';

interface UseNotesLockArgs {
  // This notes key's lock as last seen in the game snapshot.
  lock: NotesLock | undefined;
  // Reads the editor's current content at the moment a save goes out.
  getHtml: () => string;
  // `quiet` for a retry, which must not report a failure on every try.
  claim: (quiet?: boolean) => Promise<boolean>;
  refresh: () => Promise<void>;
  release: (html: string) => Promise<void>;
  save: (html: string) => Promise<void>;
  // Another tab holds the lock: discard the typing. `lost` means that the player needs it back.
  onClaimRejected: (lost: boolean) => void;
}

// Lifecycle of this tab's hold on the lock. 'claiming' covers the transaction round-trip after the first
// keystroke; typing continues locally meanwhile and is kept only if the claim succeeds.
// 'unlocked' is a claim that failed (offline): nobody else is known to hold the lock, so typing goes on and is saved plainly.
type Hold = 'idle' | 'claiming' | 'held' | 'unlocked';

export const useNotesLock = ({ lock, getHtml, claim, refresh, release, save, onClaimRejected }: UseNotesLockArgs) => {
  const latest = useLatest({ getHtml, claim, refresh, release, save, onClaimRejected });
  const holdRef = useRef<Hold>('idle');
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastBeatRef = useRef(0);
  // Local edits not yet written. Kept true after a failed write so a remote snapshot can't wipe them.
  const dirtyRef = useRef(false);
  const failedRef = useRef(false);
  const inFlightRef = useRef(0);
  // The text as last typed, for a save after the editor is gone.
  const typedRef = useRef('');
  const goneRef = useRef(false);

  // Another tab's lock counts only until NOTES_STALE_MS after we last saw it change. Timed from when this
  // tab received it — not the holder's `at` — so clock differences between devices can't matter here.
  // Every heartbeat changes `at`, which yields a new key and restarts the timer.
  const othersLockKey = lock && lock.clientId !== NOTES_CLIENT_ID ? `${lock.clientId}:${lock.at}` : null;
  const [expiredLockKey, setExpiredLockKey] = useState<string | null>(null);
  useEffect(() => {
    if (!othersLockKey) return;
    const timer = setTimeout(() => setExpiredLockKey(othersLockKey), NOTES_STALE_MS);
    return () => clearTimeout(timer);
  }, [othersLockKey]);
  const othersTyping = othersLockKey !== null && othersLockKey !== expiredLockKey;

  const othersTypingRef = useLatest(othersTyping);

  const track = useCallback((write: Promise<void>, onError?: () => void) => {
    inFlightRef.current += 1;
    write
      // Failures are already surfaced by useGame's reportSave toast; the heartbeat has no onError and is
      // best-effort by design.
      .catch(() => onError?.())
      .finally(() => {
        inFlightRef.current -= 1;
      });
  }, []);

  // Writes can settle out of order, so they are numbered: an old one says nothing about newer text.
  const writesRef = useRef({ sent: 0, worked: 0 });
  const write = useCallback(
    (sending: Promise<void>, onError: () => void) => {
      const number = ++writesRef.current.sent;
      const settled = sending.then(() => {
        writesRef.current.worked = Math.max(writesRef.current.worked, number);
        if (number === writesRef.current.sent) failedRef.current = false;
      });
      track(settled, () => {
        if (number < writesRef.current.worked) return;
        failedRef.current = true;
        if (number === writesRef.current.sent) onError(); // a newer write carries the text
      });
    },
    [track],
  );

  const savePlain = useCallback(
    (html: string) => {
      dirtyRef.current = false;
      failedRef.current = false;
      write(latest.current.save(html), () => {
        dirtyRef.current = true;
      });
    },
    [latest, write],
  );

  // Save the current content and give up the lock. Called by the idle timer, on page hide, and on unmount.
  const releaseNow = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (holdRef.current === 'unlocked') {
      holdRef.current = 'idle';
      if (dirtyRef.current) savePlain(typedRef.current);
    }
    if (holdRef.current !== 'held') return;
    holdRef.current = 'idle';
    dirtyRef.current = false;
    // The editor can be gone when a slow claim arrives, so the text as typed stands in for it.
    const html = goneRef.current ? typedRef.current : latest.current.getHtml();
    // The release is a transaction, which fails offline. A plain save waits for the connection instead.
    // After more typing, the newer claim saves. It can also be refused, and then nothing of it may be written.
    write(latest.current.release(html), () => {
      if (typedRef.current === html) savePlain(html);
    });
  }, [latest, write, savePlain]);

  const rejectClaim = useCallback(() => {
    // A write with no answer yet can still fail, so its text counts as lost.
    const unanswered = writesRef.current.worked < writesRef.current.sent;
    const lost = failedRef.current || unanswered || holdRef.current === 'unlocked';
    failedRef.current = false;
    holdRef.current = 'idle';
    dirtyRef.current = false;
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    latest.current.onClaimRejected(lost);
  }, [latest]);

  // A failed claim means saving with no lock, which must stop once another tab is seen to hold one.
  useEffect(() => {
    if (othersTyping && holdRef.current === 'unlocked') rejectClaim();
  }, [othersTyping, rejectClaim]);

  // A tab with no lock asks again as the player types, so it learns of another tab before it replaces that text.
  const claimAgain = useCallback(() => {
    latest.current
      .claim(true)
      .then((claimed) => {
        // A newer claim is under way, or the lock is held.
        if (holdRef.current !== 'unlocked' && holdRef.current !== 'idle') return;
        if (!claimed) {
          if (holdRef.current === 'unlocked') rejectClaim();
          return;
        }
        const left = holdRef.current === 'idle';
        holdRef.current = 'held';
        failedRef.current = false;
        lastBeatRef.current = Date.now();
        if (left) releaseNow(); // the lock came after the last save, so it goes straight back
      })
      .catch(() => {}); // still no connection
  }, [latest, releaseNow, rejectClaim]);

  // Wire to the editor's content-change event (not selection changes).
  const noteChange = useCallback(() => {
    dirtyRef.current = true;
    typedRef.current = latest.current.getHtml();
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      idleTimerRef.current = null;
      releaseNow();
    }, NOTES_IDLE_MS);

    if (holdRef.current === 'idle') {
      holdRef.current = 'claiming';
      inFlightRef.current += 1;
      latest.current
        .claim()
        .then((claimed) => {
          if (holdRef.current !== 'claiming') return;
          if (!claimed) {
            rejectClaim();
            return;
          }
          holdRef.current = 'held';
          failedRef.current = false; // the release writes all of the text, earlier failures included
          lastBeatRef.current = Date.now();
          // The idle timer already fired (or the component unmounted) while the claim was in flight.
          if (idleTimerRef.current === null) releaseNow();
        })
        .catch(() => {
          if (holdRef.current !== 'claiming') return;
          // The other lock can arrive before the failure does.
          if (othersTypingRef.current) {
            rejectClaim();
            return;
          }
          holdRef.current = 'unlocked';
          if (idleTimerRef.current === null) releaseNow();
        })
        .finally(() => {
          inFlightRef.current -= 1;
        });
    } else if (Date.now() - lastBeatRef.current >= NOTES_HEARTBEAT_MS) {
      if (holdRef.current === 'held') {
        lastBeatRef.current = Date.now();
        track(latest.current.refresh());
      } else if (holdRef.current === 'unlocked' && navigator.onLine) {
        lastBeatRef.current = Date.now();
        claimAgain();
      }
    }
  }, [latest, releaseNow, rejectClaim, claimAgain, track, othersTypingRef]);

  // Save on blur without giving up the lock — it still releases NOTES_IDLE_MS after the last change.
  const noteBlur = useCallback(() => {
    if (!dirtyRef.current || (holdRef.current !== 'held' && holdRef.current !== 'unlocked')) return;
    savePlain(latest.current.getHtml());
  }, [latest, savePlain]);

  // True while applying a remote value could clobber local work: mid-edit, mid-write, or holding unsaved text.
  const isBusy = useCallback(() => holdRef.current !== 'idle' || inFlightRef.current > 0 || dirtyRef.current, []);

  // Timers don't survive a closed tab or a backgrounded mobile app, so save and release right away rather
  // than leaving other screens locked out until the lock goes stale.
  useEffect(() => {
    // shortcut: saves before the claim answers, so it can overwrite a claim not seen yet. Upgrade with a server-side save queue.
    const saveUnclaimed = () => {
      if (holdRef.current === 'claiming' && !othersTypingRef.current) savePlain(typedRef.current);
    };
    const handleHide = () => {
      saveUnclaimed();
      releaseNow();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') handleHide();
    };
    goneRef.current = false;
    // Before `pagehide`, which is too late for a write to reach the local copy.
    window.addEventListener('beforeunload', saveUnclaimed);
    window.addEventListener('pagehide', handleHide);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('beforeunload', saveUnclaimed);
      window.removeEventListener('pagehide', handleHide);
      document.removeEventListener('visibilitychange', handleVisibility);
      releaseNow();
      goneRef.current = true;
    };
  }, [releaseNow, savePlain, othersTypingRef]);

  return { othersTyping, noteChange, noteBlur, isBusy };
};
