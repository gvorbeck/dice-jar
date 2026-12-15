import { useEffect, useState } from 'react';
import { useDebouncedSave } from './useDebouncedSave';
import { useWriteStatus } from './useWriteStatus';
import type { SaveState } from './saveText';

/**
 * A sheet loaded once and edited in local state, the source of truth while the page is open. `up` changes a copy. Each change is written
 * once it has been still for a moment, and at once when the page hides or closes; what was loaded isn't written back. `saved` is '' until
 * the first edit and after a failed write (`failed` says so). `thing` is what the page edits, as useWriteStatus takes it.
 */
export function useSheetEdits<T>(init: T, write: (v: T) => Promise<unknown>, thing: string) {
  const [value, setValue] = useState(init);
  const { failed, track } = useWriteStatus(thing);
  const [saved, setSaved] = useState<SaveState>('');
  const up = (fn: (draft: T) => void) => {
    setSaved('saving');
    setValue((prev) => {
      const d = structuredClone(prev);
      fn(d);
      return d;
    });
  };
  // A save resolves once queued, because offline the server's answer can take any time and waiting for it would hold every later edit in memory.
  // shortcut: a write the server refuses is reported but not retried by the hook; the next edit resends it through the diff.
  const { onChange: save } = useDebouncedSave((v: T) => {
    void track('save', write(v)).then((ok) => setSaved(ok ? 'saved' : ''));
    return Promise.resolve();
  }, 600);
  useEffect(() => void (value !== init && save(value)), [value, init, save]);
  return { value, up, saved, failed, track };
}
