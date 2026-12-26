import { useEffect, useState } from 'react';
import { useDebouncedSave } from './useDebouncedSave';
import { useSaveState } from './useSaveState';
import { useWriteStatus } from './useWriteStatus';

/**
 * A sheet loaded once and edited in local state, the source of truth while the page is open. `up` changes a copy. Each change is written
 * once it has been still for a moment, and at once when the page hides or closes; what was loaded isn't written back. `saved` is '' until
 * the first edit and after a failed write (`failed` says so). `thing` is what the page edits, as useWriteStatus takes it.
 * `watch` reports what someone else saved, with a merge (see sheetStore's watch). Give it a stable function: a new one subscribes again.
 */
export function useSheetEdits<T>(
  init: T,
  write: (v: T) => Promise<unknown>,
  thing: string,
  watch?: (onRemote: (remote: T, merge: (local: T) => T) => void) => () => void,
) {
  const [value, setValue] = useState(init);
  const { failed, track } = useWriteStatus(thing);
  const { saved: written, sent } = useSaveState(track);
  const up = (fn: (draft: T) => void) => {
    setValue((prev) => {
      const d = structuredClone(prev);
      fn(d);
      return d;
    });
  };
  // A save resolves once queued, because offline the server's answer can take any time and waiting for it would hold every later edit in memory.
  // shortcut: a write the server refuses is reported but not retried by the hook; the next edit resends it through the diff.
  const {
    onChange: save,
    isPending,
    noteRemoteValue,
  } = useDebouncedSave((v: T) => {
    sent('save', write(v));
    return Promise.resolve();
  }, 600);
  useEffect(() => void (value !== init && save(value)), [value, init, save]);
  useEffect(
    () =>
      watch?.((remote, merge) => {
        noteRemoteValue(remote); // the server moved on, so writing back what this tab last saved is a real change again
        setValue(merge);
      }),
    [watch, noteRemoteValue],
  );
  return { value, up, saved: isPending ? 'saving' : written, failed, track };
}
