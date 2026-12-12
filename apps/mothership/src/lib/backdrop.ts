import { useState } from 'react';
import { store } from '@dice-jar/browser';

/** localStorage key of the backdrop pause, so it holds from page to page. */
const PAUSED = 'ms.paused';

/** Whether the moving backdrop is paused, and a toggle. */
export const usePaused = () => {
  const [paused, setPaused] = useState(() => store.get(PAUSED) === '1');
  const toggle = () =>
    setPaused((p) => {
      store.set(PAUSED, p ? '0' : '1');
      return !p;
    });
  return [paused, toggle] as const;
};
