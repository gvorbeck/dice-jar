import { useCallback, useState } from 'react';

/**
 * Follows a page's writes without holding them up. `failed` is what to tell the player ('' when all is well), and `track` resolves to
 * whether the write went through. One flag per `kind` of write, so one succeeding never hides another still failing.
 * `thing` is what the page edits, for when someone deletes it while it is open.
 */
export function useWriteStatus(thing: string) {
  const [fails, setFails] = useState<Record<string, boolean>>({});
  const [gone, setGone] = useState(false);
  const track = useCallback((kind: string, write: Promise<unknown>) => {
    const report = (ok: boolean) => {
      setFails((f) => (!!f[kind] === !ok ? f : { ...f, [kind]: !ok }));
      return ok;
    };
    return write.then(
      () => report(true),
      (e: unknown) => {
        if ((e as { code?: string } | undefined)?.code === 'not-found') setGone(true);
        return report(false);
      },
    );
  }, []);
  const failed = gone
    ? `Not saved: this ${thing} was deleted from the game.`
    : Object.values(fails).includes(true)
      ? 'Not saved: check your connection and reload.'
      : '';
  return { failed, track };
}
