/** Marks a key that exists in the old value but not the new one. */
export const REMOVED = Symbol('removed');
export type Change = [path: string[], value: unknown];

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Text to compare. Firestore gives the keys of an object back sorted, also inside an array. */
const textOf = (v: unknown) =>
  JSON.stringify(v, (_, x: unknown) => (isObj(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

/**
 * The smallest set of leaf writes that turns `prev` into `next`. Plain objects are walked key by key; arrays and
 * primitives are compared whole. Saving only these keeps two devices editing different fields of one agent from
 * overwriting each other.
 */
export function diffPaths(prev: unknown, next: unknown, path: string[] = []): Change[] {
  if (isObj(prev) && isObj(next)) {
    return [...new Set([...Object.keys(prev), ...Object.keys(next)])].flatMap((k) =>
      next[k] === undefined ? [[[...path, k], REMOVED] as Change] : diffPaths(prev[k], next[k], [...path, k]),
    );
  }
  return textOf(prev) === textOf(next) ? [] : [[path, defined(next)]];
}

// Firestore rejects undefined anywhere in a written value; drop those keys from plain objects and arrays, leave anything else as is.
const defined = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(defined)
    : isObj(v) && Object.getPrototypeOf(v) === Object.prototype
      ? Object.fromEntries(Object.entries(v).flatMap(([k, x]) => (x === undefined ? [] : [[k, defined(x)]])))
      : v;

/** The value at `path` inside `v`, or undefined. */
export const at = (v: unknown, path: string[]) => path.reduce<unknown>((o, k) => (o as Record<string, unknown> | null)?.[k], v);

/** For an array used as a set: what was added and removed, so a write can leave other writers' additions in place. */
export function setDelta(prev: unknown, next: unknown) {
  const a = Array.isArray(prev) ? prev : [],
    b = Array.isArray(next) ? next : [];
  return { add: b.filter((x) => !a.includes(x)), remove: a.filter((x) => !b.includes(x)) };
}

/** `obj` with the leaf at `path` set to `v` (or deleted for REMOVED); untouched branches are shared, not copied. */
function setPath(obj: unknown, path: string[], v: unknown): unknown {
  if (!path.length) return v;
  const k = path[0]!, // not empty: checked above
    rest = path.slice(1),
    o = { ...(isObj(obj) ? obj : {}) };
  if (!rest.length && v === REMOVED) delete o[k];
  else o[k] = setPath(o[k], rest, v);
  return o;
}

/**
 * Three-way merge for a value someone else saved while this tab had it open: `local` plus every leaf that `remote`
 * changed from `base` (what this tab last read or wrote), except leaves `local` changed too, which stay local.
 * Arrays at `sets` (dotted paths) are sets: local keeps its own additions and removals and takes remote's too.
 */
export function mergeRemote<T>(base: T, local: T, remote: T, sets: string[] = []): T {
  const mine = diffPaths(base, local).map(([p]) => p);
  const overlaps = (p: string[]) =>
    mine.some((m) => (m.length <= p.length ? m.every((k, i) => k === p[i]) : p.every((k, i) => k === m[i])));
  const merged = diffPaths(base, remote).reduce<unknown>((out, [p, v]) => (overlaps(p) ? out : setPath(out, p, v)), local);
  return sets.reduce((out, s) => {
    const p = s.split('.'),
      { add, remove } = setDelta(at(base, p), at(remote, p)),
      own = at(local, p);
    if (!add.length && !remove.length) return out;
    const kept = Array.isArray(own) ? own.filter((x) => !remove.includes(x)) : [];
    return setPath(out, p, [...kept, ...add.filter((x) => !kept.includes(x))]);
  }, merged) as T;
}

/**
 * What this tab last read or wrote, per key, so a save can send only the leaves that differ from it and a second device
 * changing other fields isn't overwritten (the same field still goes to whoever writes last).
 */
export function trackSaves() {
  const known = new Map<string, unknown>();
  // Which send `known` stands for (0 = what was read), so overlapping rejections only ever move it back to an older base.
  const sends = new Map<string, { n: number; at: number }>();
  const put = (key: string, v: unknown) => void (v === undefined ? known.delete(key) : known.set(key, v));
  return {
    /** What to diff the next save against; undefined when this tab never read or wrote `key`. */
    base: (key: string) => known.get(key),
    /** Records what the server holds (undefined: nothing any more). Sends still in flight no longer move it back. */
    read: (key: string, value: unknown) => {
      put(key, value);
      sends.delete(key);
    },
    /**
     * Runs `write`, which sends what turns `base` into `next`. The base moves forward as the write is sent, so a value put back
     * before the server answers is still sent; a rejected write moves it back, so its changes go out again with the next diff.
     */
    send: <T>(key: string, next: unknown, write: () => Promise<T>, base = known.get(key)): Promise<T> => {
      const sent = write(); // first, so a write that throws before it is sent moves nothing
      const s = sends.get(key) ?? { n: 0, at: 0 };
      sends.set(key, s);
      const baseAt = s.at;
      s.at = ++s.n;
      put(key, next);
      return sent.catch((e) => {
        // A newer write may already have moved the base on; this one's changes must go out again either way, so go back to its base
        // unless an older rejection already went further back. A read since then already makes the next diff resend them.
        if (sends.get(key) === s && baseAt < s.at) {
          put(key, base);
          s.at = baseAt;
        }
        throw e;
      });
    },
  };
}
