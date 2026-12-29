import { diffPaths, mergeRemote } from '@dice-jar/diff';

interface Entry {
  id: string;
}
export const byId = <T extends Entry>(list: T[]): Record<string, T> => Object.fromEntries(list.map((x) => [x.id, x]));

/** The order says nothing: a new row goes last in what is stored. */
export const sameList = (a: Entry[], b: Entry[]) => !diffPaths(byId(a), byId(b)).length;

/** `theirs`, with every row and field that `mine` changed since `base`. The stored order stays, and new rows go last. */
export const mergeLists = <T extends Entry>(base: T[], mine: T[], theirs: T[]): T[] => {
  const merged: Partial<Record<string, T>> = mergeRemote(byId(base), byId(mine), byId(theirs));
  const ids = new Set([...theirs, ...mine].map((x) => x.id));
  return [...ids].flatMap((id) => merged[id] ?? []);
};
