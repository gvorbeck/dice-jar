import { useSyncExternalStore } from 'react';

/** Below this width the sheet shows one section at a time. */
export const PHONE = '(max-width: 720px)';

const subscribe = (fire: () => void) => {
  const m = matchMedia(PHONE);
  m.addEventListener('change', fire);
  return () => m.removeEventListener('change', fire);
};

export const usePhone = () => useSyncExternalStore(subscribe, () => matchMedia(PHONE).matches);
