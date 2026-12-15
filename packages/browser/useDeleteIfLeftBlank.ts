import { useEffect, useRef } from 'react';

/**
 * Deletes a sheet that is still blank when its page closes, so the game keeps no card nobody made.
 * Each cleanup starts the delete a tick later, and the next effect run cancels it: only the last cleanup, when the page
 * closes, gets through, and StrictMode's dev-only unmount and remount cancels it too. `remove` must check that the stored
 * sheet is still blank, since another tab may have filled it in.
 * shortcut: only leaving within the app counts; a closed tab still leaves the card (pagehide would also fire on reload,
 * deleting it from under the reloaded page). Sweep old blank sheets from the game page if strays pile up.
 */
export const useDeleteIfLeftBlank = <T>(value: T, blank: (v: T) => boolean, remove: () => Promise<void>) => {
  const pending = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    clearTimeout(pending.current);
    return () => {
      pending.current = setTimeout(() => void (blank(value) && remove().catch(console.error)));
    };
  }, [value, blank, remove]);
};
