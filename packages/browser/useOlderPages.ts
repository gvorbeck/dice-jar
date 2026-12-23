import { useCallback, useState } from 'react';

const PAGE = 50;

/**
 * A live list of the newest entries (newest first, at most one page), plus older pages loaded on request. `load(before)` gives the page
 * before a time, newest first. Once paging starts, the entries shown at that moment stay, so one that a new entry pushes out of the live
 * window does not vanish.
 * shortcut: more than a page of new entries while older pages are shown leaves a gap; reload the page to close it.
 */
export function useOlderPages<T extends { id: string; createdAt: number }>(newest: T[], load: (before: number) => Promise<T[]>) {
  const [older, setOlder] = useState<T[]>([]);
  const [ended, setEnded] = useState(false);
  const live = new Map(newest.map((e) => [e.id, e]));
  const list = older.length ? [...newest, ...older.filter((e) => !live.has(e.id))].sort((a, b) => b.createdAt - a.createdAt) : newest;
  const oldest = list.at(-1);
  const more = useCallback(async () => {
    if (!oldest) return;
    const page = await load(oldest.createdAt);
    setOlder((kept) => [...(kept.length ? kept : newest), ...page]);
    setEnded(page.length < PAGE);
  }, [load, newest, oldest]);
  return { list, more, done: ended || newest.length < PAGE };
}
