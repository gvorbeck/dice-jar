import { useCallback, useRef, useState } from 'react';
import type { SaveState } from './saveText';
import type { useWriteStatus } from './useWriteStatus';

/**
 * A page's save status: 'saving' from the moment a write is sent, 'saved' once the newest write has its answer, '' after it fails.
 * Firestore answers writes in the order they were sent, so the answer to an older write says nothing about a newer one still waiting.
 */
export function useSaveState(track: ReturnType<typeof useWriteStatus>['track']) {
  const [saved, setSaved] = useState<SaveState>('');
  const newest = useRef(0);
  const sent = useCallback(
    (kind: string, write: Promise<unknown>) => {
      const n = ++newest.current;
      setSaved('saving');
      void track(kind, write).then((ok) => n === newest.current && setSaved(ok ? 'saved' : ''));
    },
    [track],
  );
  return { saved, sent };
}
