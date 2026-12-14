import { useCallback, useSyncExternalStore } from 'react';

/** Below this width the sheet shows one section at a time. */
export const PHONE = '(max-width: 720px)';
/** From this width the sheet's panels sit in three columns, below it in two. */
export const WIDE = '(min-width: 1100px)';

const useMedia = (query: string) =>
  useSyncExternalStore(
    useCallback(
      (fire: () => void) => {
        const m = matchMedia(query);
        m.addEventListener('change', fire);
        return () => m.removeEventListener('change', fire);
      },
      [query],
    ),
    () => matchMedia(query).matches,
  );

export const usePhone = () => useMedia(PHONE);
export const useWide = () => useMedia(WIDE);
