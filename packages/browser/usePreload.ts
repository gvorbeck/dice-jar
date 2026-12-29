import { useEffect } from 'react';

/** Fetches lazy files ahead of time, so that one opened for the first time also works without a connection. */
export function usePreload(load: () => Promise<unknown>) {
  useEffect(() => {
    const preload = () => {
      // A file that fails to load stays failed for the whole visit.
      if (!navigator.onLine) return;
      // shortcut: on a weak connection a failure here can reload the page once (staleBuild.ts). Upgrade if players report it.
      load().catch((error: unknown) => console.warn('Failed to load files ahead:', error));
    };
    preload();
    window.addEventListener('online', preload);
    return () => window.removeEventListener('online', preload);
  }, [load]);
}
