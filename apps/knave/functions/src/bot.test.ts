// The /gq commands end to end, against a small in-memory stand-in for Firestore.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newCharacter } from '../../src/model/character';

const store = new Map<string, Record<string, unknown>>();
let ids = 0;
const snap = (path: string) => {
  const d = store.get(path);
  return { id: path.split('/').at(-1)!, exists: !!d, data: () => d && structuredClone(d), get: (f: string) => d?.[f] };
};
const ref = (path: string) => ({
  path,
  get: async () => snap(path),
  set: async (v: Record<string, unknown>) => void store.set(path, structuredClone(v)),
  delete: async () => void store.delete(path),
  update: async (v: Record<string, unknown>) => {
    const d = store.get(path)!;
    for (const [k, x] of Object.entries(v)) {
      const [a, b] = k.split('.') as [string, string?];
      if (b) (d[a] as Record<string, unknown>)[b] = x;
      else d[a] = x;
    }
  },
});
const query = (p: string, filters: [string, unknown][] = []) => ({
  doc: () => ref(`${p}/id${++ids}`),
  select: () => query(p, filters),
  where: (f: string, _op: string, v: unknown) => query(p, [...filters, [f, v]]),
  get: async () => ({
    docs: [...store.keys()]
      .filter((k) => k.startsWith(`${p}/`) && !k.slice(p.length + 1).includes('/') && filters.every(([f, v]) => store.get(k)![f] === v))
      .map((k) => ({ ...snap(k), ref: ref(k) })),
  }),
});
type Ref = ReturnType<typeof ref>;
vi.mock('firebase-admin/firestore', () => ({
  Timestamp: { fromMillis: (ms: number) => ({ ms }) },
  getFirestore: () => ({
    doc: ref,
    collection: (p: string) => query(p),
    runTransaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        get: (r: Ref) => r.get(),
        set: (r: Ref, v: Record<string, unknown>) => r.set(v),
        update: (r: Ref, v: Record<string, unknown>) => r.update(v),
        delete: (r: Ref) => r.delete(),
      }),
  }),
}));
vi.mock('node:crypto', async (orig) => ({
  ...(await orig<typeof import('node:crypto')>()),
  randomInt: (_min: number, max: number) => (max === 2 ** 47 ? Math.floor(max * 0.101) : 3),
})); // a d20 rolls a 3, a d6 a 1

const { clearCaches } = await import('../../../../packages/discord-bot/bot');
const { gq: bot } = await import('./bot');
const { premiumRefusal } = await import('./discord');
const { discordChannel } = await import('../../../../packages/discord-bot/webhook');

const renew = vi.fn(async (): Promise<number | null> => null);
const channel = discordChannel({
  game: (g) => ref(`games/${g}`),
  member: (g, uid) => ref(`games/${g}/members/${uid}`),
  secret: (g) => ref(`gameSecrets/${g}`),
  hello: () => '',
  deleteField: null,
  HttpsError: Error,
  warn: () => {},
});
const gq = (r: typeof renew) => bot({ refusal: premiumRefusal(r), connected: channel.connected });
let clock = Date.now();
const cmd = async (name: string, options: Record<string, string | number | boolean> = {}, permissions = '0') => {
  const r = (await gq(renew)(
    {
      type: 2,
      guild_id: 'G',
      channel_id: 'C',
      member: { user: { id: 'u1' }, nick: 'Dan', permissions },
      data: {
        name: 'gq',
        options: [{ name, type: 1, options: Object.entries(options).map(([n, value]) => ({ name: n, type: 3, value })) }],
      },
    },
    (clock += 10_000),
  )) as { data: { content: string; flags: number } };
  return r.data.content;
};
const sheet = () => store.get('games/g/characters/c1')!['character'] as { hp: number; wounds: number };
const rolls = () => [...store].filter(([k]) => k.startsWith('games/g/rolls/')).map(([, v]) => v);

beforeEach(() => {
  clearCaches();
  store.clear();
  renew.mockClear();
  renew.mockResolvedValue(null);
  const c = { ...newCharacter(), created: true, name: 'Mab', hp: 5, hpMax: 6, wounds: 1 };
  c.abilities.str = 2;
  store.set('games/g', { supporterUntil: clock + 10 ** 9 });
  store.set('games/g/characters/c1', { name: 'Mab', hp: 5, character: c });
  store.set('discordGuilds/G', { gameId: 'g' });
  store.set('discordClaims/g_u1', { gameId: 'g', userId: 'u1', characterId: 'c1' });
});

describe('premium', () => {
  it('refuses a game that has none, at link and at every command', async () => {
    store.set('games/g', {});
    expect(await cmd('sheet')).toContain('part of premium');
    expect(await cmd('link', { game: 'g' }, '16')).toContain('part of premium');
    expect(renew).not.toHaveBeenCalled();
  });
  it('changes nothing when the renewal is slower than Discord waits, and works once it is through', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      store.set('games/g', { supporterUntil: 1 });
      let renewed!: (until: number) => void;
      renew.mockReturnValueOnce(new Promise((done) => (renewed = done)));
      const slow = cmd('damage', { dice: '2' });
      await vi.advanceTimersByTimeAsync(3000); // Discord gives up here
      renewed(clock + 10 ** 9);
      expect(await slow).toContain('Try again');
      expect(sheet().hp).toBe(5);
      expect(rolls()).toHaveLength(0);
      store.set('games/g', { supporterUntil: clock + 10 ** 9 }); // what the renewal writes
      await cmd('damage', { dice: '2' });
      expect(sheet().hp).toBe(3);
    } finally {
      vi.useRealTimers();
    }
  });
  it('renews a lease that ran out, and refuses when the subscription has ended', async () => {
    store.set('games/g', { supporterUntil: 1 });
    expect(await cmd('sheet')).toContain('part of premium');
    renew.mockResolvedValue(clock + 10 ** 9);
    expect(await cmd('sheet')).toContain('Mab');
  });
});

describe('/gq roll', () => {
  it('makes a check with the claimed character, and logs it', async () => {
    expect(await cmd('roll', { test: 'str' })).toContain('Check \\(STR\\) · d20 3 + 2 STR = 5 against 16: failure');
    expect(rolls()).toMatchObject([{ characterId: 'c1', characterName: 'Mab', label: 'Check (STR)', total: 5 }]);
  });
  it('attacks against an Armor Class, with advantage', async () => {
    expect(await cmd('roll', { test: 'str', ac: 10, advantage: 5 })).toContain('Attack \\(STR\\)');
    expect(rolls()).toMatchObject([{ total: 10 }]);
  });
  it('rolls plain dice with no claim, under the player’s name', async () => {
    store.delete('discordClaims/g_u1');
    await cmd('roll', { test: '2d6+1' });
    expect(rolls()).toMatchObject([{ characterId: '', characterName: 'Dan', label: '2d6+1', total: 3 }]);
    expect(await cmd('roll', { test: 'str' })).toContain('Claim your character first');
  });
  it('says what is wrong with dice it cannot read', async () => {
    expect(await cmd('roll', { test: 'banana' })).toContain('Unexpected');
  });
});

describe('/gq damage and rest', () => {
  it('takes damage from HP, then fills wounds (p. 6)', async () => {
    expect(await cmd('damage', { dice: '8' })).toContain('HP 5 → 0 · wounds 1 → 4 of 10');
    expect(sheet()).toMatchObject({ hp: 0, wounds: 4 });
    expect(store.get('games/g/characters/c1')).toMatchObject({ hp: 0 });
    expect(rolls()).toMatchObject([{ label: 'Damage', total: 8 }]);
  });
  it('says when the character dies', async () => {
    expect(await cmd('damage', { dice: '40' })).toContain('dead');
  });
  it('rests: HP to maximum, and a wound healed in a safe haven (p. 6)', async () => {
    await cmd('rest', { safe: true });
    expect(sheet()).toMatchObject({ hp: 6, wounds: 0 });
  });
  it('keeps a locked game shut to a server without its password', async () => {
    store.set('games/g', { supporterUntil: clock + 10 ** 9, locked: true });
    expect(await cmd('rest')).toContain('has a password');
    expect(sheet().hp).toBe(5);
  });
});

describe('/gq sheet and suggestions', () => {
  const typing = async (test: string) => {
    const r = (await gq(renew)({
      type: 4,
      guild_id: 'G',
      channel_id: 'C',
      member: { user: { id: 'u1' }, permissions: '0' },
      data: { options: [{ name: 'r', type: 1, options: [{ name: 't', type: 3, value: test, focused: true }] }] },
    })) as { data: { choices: { name: string; value: string }[] } };
    return r.data.choices.map((c) => c.name);
  };

  it('shows the sheet', async () => {
    expect(await cmd('sheet')).toContain('HP 5 of 6 · wounds 1 of 10 · AC 11');
  });
  it('asks for a claim, and says when the character is gone', async () => {
    store.delete('games/g/characters/c1');
    expect(await cmd('damage', { dice: '1' })).toContain('no longer in this game');
    store.delete('discordClaims/g_u1');
    expect(await cmd('rest')).toContain('Claim your character first');
  });
  it('refuses damage it cannot read', async () => {
    expect(await cmd('damage', { dice: 'lots' })).toContain('Use dice like');
  });
  it('suggests abilities with their scores, and typed dice', async () => {
    expect(await typing('str')).toEqual(['STR 2']);
    expect(await typing('2d6')).toEqual(['Roll 2d6']);
    expect(await typing('')).toHaveLength(7);
    store.delete('discordClaims/g_u1');
    clearCaches();
    expect(await typing('wisdom')).toEqual(['WIS']);
  });
});

describe('/gq at the edges', () => {
  it('does not rest the dead (p. 6)', async () => {
    store.set('games/g/characters/c1', { name: 'Mab', hp: 0, character: { ...newCharacter(), name: 'Mab', hp: 0, hpMax: 6, wounds: 10 } });
    expect(await cmd('rest', { safe: true })).toContain('dead');
    expect(sheet()).toMatchObject({ hp: 0, wounds: 10 });
    expect(rolls()).toEqual([]);
  });
  it('rolls with no ability even when the sheet is damaged', async () => {
    store.set('games/g/characters/c1', { name: 'Mab', character: { junk: true } });
    expect(await cmd('roll', { test: 'none' })).toContain('Check · d20 3');
  });
  it('drops the claim on a deleted character, and says so', async () => {
    store.delete('games/g/characters/c1');
    expect(await cmd('sheet')).toContain('no longer in this game');
    expect(store.has('discordClaims/g_u1')).toBe(false);
  });
});

describe('/gq with what it cannot use', () => {
  it('refuses check options beside plain dice', async () => {
    expect(await cmd('roll', { test: 'd20+3', ac: 12 })).toContain('go with an ability test');
    expect(rolls()).toEqual([]);
  });
  it('keeps the damage log within the rules’ 1000 characters', async () => {
    await cmd('damage', { dice: '99d999+99d999+99d999' });
    expect((rolls()[0]!['detail'] as string).length).toBeLessThanOrEqual(1000);
  });
  it('says when the sheet is damaged', async () => {
    store.set('games/g/characters/c1', { name: 'Mab', character: { junk: true } });
    for (const [name, options] of [
      ['sheet', {}],
      ['rest', {}],
      ['damage', { dice: '1' }],
      ['roll', { test: 'str' }],
    ] as const)
      expect(await cmd(name, options)).toContain('damaged');
  });
});

describe('/gq answers for each case the same way', () => {
  it('refuses a difficulty beside an Armor Class', async () => {
    expect(await cmd('roll', { test: 'str', difficulty: 8, ac: 12 })).toContain('cannot go together');
    expect(rolls()).toEqual([]);
  });
  it('drops the claim on a deleted character at a change too', async () => {
    store.delete('games/g/characters/c1');
    expect(await cmd('damage', { dice: '1' })).toContain('no longer in this game');
    expect(store.has('discordClaims/g_u1')).toBe(false);
  });
  it('keeps the claim while a player only types', async () => {
    store.delete('games/g/characters/c1');
    await gq(renew)({
      type: 4,
      guild_id: 'G',
      channel_id: 'C',
      member: { user: { id: 'u1' }, permissions: '0' },
      data: { options: [{ name: 'roll', type: 1, options: [{ name: 'test', type: 3, value: '', focused: true }] }] },
    });
    expect(store.has('discordClaims/g_u1')).toBe(true);
  });
});

describe('/gq with many dice', () => {
  it('still shows the total, and what the damage did', async () => {
    expect(await cmd('roll', { test: '99d20+99d20+99d20' })).toMatch(/… = 891$/);
    expect(await cmd('damage', { dice: '99d999+99d999+99d999' })).toContain('dead');
  });
});

describe('/gq with a webhook on the game', () => {
  beforeEach(() => void store.set('gameSecrets/g', { webhookUrl: 'https://discord.com/api/webhooks/1/x' }));

  it('answers the player privately and leaves the roll for the trigger to post', async () => {
    for (const [name, options] of [
      ['roll', { test: 'str' }],
      ['damage', { dice: '1' }],
      ['rest', {}],
    ] as const)
      expect(await cmd(name, options)).toContain('Posted to the game');
    expect(rolls()).toHaveLength(3);
    expect(rolls().some((r) => r['answered'])).toBe(false);
  });
  it('marks a roll as answered when there is none, so the trigger does not post it again', async () => {
    store.delete('gameSecrets/g');
    expect(await cmd('roll', { test: 'str' })).not.toContain('Posted to');
    expect(rolls()).toMatchObject([{ answered: true }]);
  });
});
