import { at, diffPaths, mergeRemote, type Change } from '@dice-jar/diff';

/** One change of the sheet that can be put back. */
export interface Step<R> {
  before: R;
  after: R;
  label: string;
}
/** What a change did. `label` is the name of the rule that made it. */
export type Edit<R> = Omit<Step<R>, 'label'> & { label?: string | undefined };
const MOST = 30;

const isText = ([, value]: Change) => typeof value === 'string';
/** "hpMax" is "hp max", and a short name such as "hp" is written in capitals. */
const words = (name: string) =>
  name.length < 4 ? name.toUpperCase() : name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/ [A-Z]/g, (c) => c.toLowerCase());
const isWord = (key = '') => /^[a-z]+$/i.test(key);
/** A name for each value. A key that is no word, such as the ID of an item, gives the name of what holds it. */
const describe = (before: unknown, leaves: Change[]) => {
  const parts = leaves.map(([path, value]) => {
    const name = words(path.filter(isWord).at(-1) ?? '');
    return typeof value === 'number' && isWord(path.at(-1)) ? `${name} ${at(before, path) ?? 0}→${value}` : name;
  });
  return parts.slice(0, 2).join(', ') + (parts.length > 2 ? ` +${parts.length - 2}` : '');
};

/** True when two values differ in text only. */
const isTyped = (a: unknown, b: unknown): boolean =>
  (typeof a === 'string' && typeof b === 'string') ||
  (typeof a === 'object' && typeof b === 'object' && a && b
    ? Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([key, value]) => isTyped(value, at(b, [key])))
    : a === b);
/** The list that a player types in, when that is all that a change did. */
const typedIn = (before: unknown, after: unknown) => {
  const [leaf, ...more] = diffPaths(before, after);
  return leaf && !more.length && isTyped(at(before, leaf[0]), leaf[1]) ? leaf[0].join('.') : undefined;
};

/**
 * The steps after a change. A field of text has the undo of the browser, so typing in it makes no step.
 * shortcut: a choice that the record stores as text makes no step either; give the change a `label` when one needs it.
 */
export function addStep<R>(steps: Step<R>[], { before, after, label }: Edit<R>): Step<R>[] {
  const leaves = diffPaths(before, after);
  if (!leaves.length || (!label && leaves.every(isText))) return steps;
  const last = steps.at(-1);
  const list = label ? undefined : typedIn(before, after);
  // The name of an item is stored in its list, so each letter changes the list. All of it is one step.
  if (last && list && typedIn(last.before, last.after) === list) return [...steps.slice(0, -1), { ...last, after }];
  return [...steps, { before, after, label: label ?? describe(before, leaves) }].slice(-MOST);
}

/** A new record without the change of `step`. What changed after it stays. */
export const undoStep = <R>({ before, after }: Step<R>, now: R): R => ({ ...mergeRemote(after, now, before) });
