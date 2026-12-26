import { describe, expect, it } from 'vitest';
import { mayEnter } from './access';

const docs = new Set(['games/open', 'games/shut', 'games/shut/members/m1']);
const db = { doc: (path: string) => ({ get: async () => ({ exists: docs.has(path), get: () => path === 'games/shut' }) }) };

describe('mayEnter', () => {
  it('lets anyone into a game with no password', async () => {
    await expect(mayEnter(db, 'open', undefined)).resolves.toBe(true);
  });
  it('lets only a member into a locked game', async () => {
    await expect(mayEnter(db, 'shut', undefined)).resolves.toBe(false);
    await expect(mayEnter(db, 'shut', 'stranger')).resolves.toBe(false);
    await expect(mayEnter(db, 'shut', 'm1')).resolves.toBe(true);
  });
});
