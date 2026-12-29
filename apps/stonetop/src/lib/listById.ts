import { diffPaths, mergeRemote } from '@dice-jar/diff';

interface Entry {
  id: string;
}
export const byId = <T extends Entry>(list: T[]): Record<string, T> => Object.fromEntries(list.map((x) => [x.id, x]));

/** The order says nothing: a new row goes last in what is stored. */
export const sameList = (a: Entry[], b: Entry[]) => !diffPaths(byId(a), byId(b)).length;

const isList = (x: unknown): x is Entry[] => Array.isArray(x) && x.every((row: Partial<Entry> | null) => typeof row?.id === 'string');

/**
 * `theirs`, with every row and field that `mine` changed since `base`. The stored order stays. A new row stands before the one that it
 * precedes in `mine`, so that Undo returns a row to its place, and else last. A list with IDs inside a row merges in the same way.
 */
export const mergeLists = <T extends Entry>(base: T[], mine: T[], theirs: T[]): T[] => {
  const merged: Partial<Record<string, T>> = mergeRemote(byId(base), byId(mine), byId(theirs));
  const ids = theirs.map((x) => x.id);
  for (let i = mine.length - 1; i >= 0; i--) {
    const { id } = mine[i]!;
    if (ids.includes(id)) continue;
    const next = ids.indexOf(mine[i + 1]?.id ?? '');
    ids.splice(next < 0 ? ids.length : next, 0, id);
  }
  const [old, own, stored] = [byId(base), byId(mine), byId(theirs)];
  return ids.flatMap((id) => {
    const row = merged[id];
    if (!row) return [];
    const inside = Object.keys(row).flatMap((key) => {
      const [was, here, there] = [old[id], own[id], stored[id]].map((x) => (x as Record<string, unknown> | undefined)?.[key]);
      return isList(here) && isList(there) ? [[key, mergeLists(isList(was) ? was : [], here, there)]] : [];
    });
    return { ...row, ...Object.fromEntries(inside) };
  });
};
