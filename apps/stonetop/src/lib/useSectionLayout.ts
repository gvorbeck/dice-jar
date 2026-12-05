import { useState } from 'react';
import { store } from '@dice-jar/browser';

/** A page's section order as one person arranged it: the section keys of each column, by column id. Kept in that browser only. */
type SectionLayout = Record<string, string[]>;

/** Saved keys first, in the saved order; a section the saved order doesn't know (added since) follows in its default place. */
export const orderKeys = (defaults: string[], saved: string[] | undefined): string[] => {
  const known = (saved ?? []).filter((k) => defaults.includes(k));
  return [...known, ...defaults.filter((k) => !known.includes(k))];
};

export const moveKey = (keys: string[], key: string, delta: -1 | 1): string[] => {
  const from = keys.indexOf(key);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= keys.length) return keys;
  const next = [...keys];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
};

/** Browser storage is read back untrusted: a hand edit or an older build may have left anything there. */
export const parseLayout = (raw: string | null): SectionLayout => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw ?? '{}');
  } catch {
    return {};
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
  return Object.fromEntries(
    Object.entries(parsed).flatMap(([column, keys]) =>
      Array.isArray(keys) ? [[column, keys.filter((k): k is string => typeof k === 'string')]] : [],
    ),
  );
};

/**
 * One person's order for the sections of a page, saved in their browser under `storageKey`, so arranging never changes anyone
 * else's view. Each column passes its default keys, so a section added in a later build still shows up.
 */
export const useSectionLayout = (storageKey: string) => {
  const [saved, setSaved] = useState(() => ({ storageKey, layout: parseLayout(store.get(storageKey)) }));
  // A new key (e.g. another playbook in the same mounted page) reads its own saved order once, instead of the last one's.
  if (saved.storageKey !== storageKey) setSaved({ storageKey, layout: parseLayout(store.get(storageKey)) });
  const layout = saved.storageKey === storageKey ? saved.layout : {};

  const order = (column: string, defaults: string[]) => orderKeys(defaults, layout[column]);
  const move = (column: string, defaults: string[], key: string, delta: -1 | 1) => {
    // This column moves from the order on screen, which holds moves storage may have refused; other columns are read again, so another tab's moves to them are kept.
    const next = { ...layout, ...parseLayout(store.get(storageKey)), [column]: moveKey(orderKeys(defaults, layout[column]), key, delta) };
    store.set(storageKey, JSON.stringify(next));
    setSaved({ storageKey, layout: next });
  };
  const reset = () => {
    store.remove(storageKey);
    setSaved({ storageKey, layout: {} });
  };
  return { order, move, reset };
};
