import { useEffect, useRef, useState } from 'react';

/** True once `key` has been loading for 10 seconds: a game this browser never opened can't be read offline, and the page can only wait. */
export function useSlow(key: string) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    const t = setTimeout(() => setSlow(true), 10_000);
    return () => clearTimeout(t);
  }, [key]);
  return slow;
}

/** After `removing(id)`, focus moves to `target` once that row has left the live `list`, instead of falling back to the page body. */
export function useFocusAfterRemoval(list: { id: string }[] | undefined) {
  const removed = useRef<string | null>(null);
  const target = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (removed.current && list && !list.some((x) => x.id === removed.current)) {
      removed.current = null;
      target.current?.focus();
    }
  }, [list]);
  return { target, removing: (id: string) => void (removed.current = id) };
}

/** A roll's time in the reader's own time zone, 24-hour so it fits on one line; a log read later is read against the reader's clock. */
export const rollTime = (t: number) =>
  new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
