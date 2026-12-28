import { useSyncExternalStore } from 'react';
import type { SectionProps } from '@dice-jar/app';

interface Outcome<R> {
  label: string;
  line: string;
  total: number;
  set?: Partial<R>;
  quiet?: true;
  error?: true;
  jolt?: true;
}

// Failed Panic Checks since the page loaded. The button and the terminal are two sections, and both shake the heart monitor.
let jolts = 0;
const listeners = new Set<() => void>();
export const useJolts = () =>
  useSyncExternalStore(
    (listen) => (listeners.add(listen), () => listeners.delete(listen)),
    () => jolts,
  );

// shortcut: actions.ts returns `set` and `line`; when it returns a Result, `run` goes.
/** Does what an action says: an error is only shown, and any other one is logged. A quiet one is a plain change, unless the player typed it. */
export const run = <R extends object>(
  { up, act }: Pick<SectionProps<R>, 'up' | 'act'>,
  { set, quiet, error, jolt, label, line, total }: Outcome<R>,
  typed = false,
) => {
  const change = (draft: R) => void Object.assign(draft, set);
  if (error) return act({ label, detail: line });
  if (quiet && !typed) return up(change);
  if (jolt) {
    jolts++;
    listeners.forEach((listen) => listen());
  }
  act({ label, detail: line, total, change });
};
