import { store } from '@dice-jar/browser';

/** Game IDs this browser opened, newest first, kept under `key` so a landing page can offer a way back in. */
export const recentIds = (key: string): string[] => {
  try {
    const v = JSON.parse(store.get(key) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
export const rememberId = (key: string, id: string) => {
  store.set(key, JSON.stringify([id, ...recentIds(key).filter((x) => x !== id)].slice(0, 5)));
};
