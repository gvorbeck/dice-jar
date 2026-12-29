import { describe, expect, it } from 'vitest';
import { REMOVED, diffPaths, mergeRemote, setDelta, trackSaves } from './index';

describe('diffPaths', () => {
  it('returns nothing for equal values', () => {
    expect(diffPaths({ a: 1, b: { c: [1, 2] } }, { a: 1, b: { c: [1, 2] } })).toEqual([]);
  });
  it('writes only the leaves that changed, and replaces arrays whole', () => {
    const prev = { hp: 8, spent: { rest: false, sleep: false }, bonds: [1, 2] };
    const next = { hp: 7, spent: { rest: true, sleep: false }, bonds: [1, 3] };
    expect(diffPaths(prev, next)).toEqual([
      [['hp'], 7],
      [['spent', 'rest'], true],
      [['bonds'], [1, 3]],
    ]);
  });
  it('marks dropped keys, and keeps dots in keys intact', () => {
    expect(diffPaths({ advance: { 'Science(St. Louis)': 2, Law: 1 } }, { advance: { Law: 1 } })).toEqual([
      [['advance', 'Science(St. Louis)'], REMOVED],
    ]);
  });
  it('sets the whole value when the old one is missing or not an object', () => {
    expect(diffPaths(null, { hp: 1 }, ['live'])).toEqual([[['live'], { hp: 1 }]]);
    expect(diffPaths(undefined, { hp: 1 })).toEqual([[[], { hp: 1 }]]);
  });
  it('drops undefined keys inside a value written whole, which Firestore rejects', () => {
    const [[, value]] = diffPaths({ npcs: [] }, { npcs: [{ id: 'a', pronouns: undefined, tags: [{ x: undefined }] }] }) as [
      [string[], unknown],
    ];
    expect(value).toStrictEqual([{ id: 'a', tags: [{}] }]);
  });
});

describe('setDelta', () => {
  it('lists only what this writer added and removed', () => {
    expect(setDelta(['Law', 'Dodge'], ['Dodge', 'HUMINT'])).toEqual({ add: ['HUMINT'], remove: ['Law'] });
  });
  it('treats a missing old value as empty', () => {
    expect(setDelta(undefined, ['Law'])).toEqual({ add: ['Law'], remove: [] });
  });
});

describe('mergeRemote', () => {
  const base = { hp: 11, wp: 10, checked: ['Alertness'], spent: { rest: false, sleep: false } };
  it('takes what someone else changed', () => {
    expect(mergeRemote(base, base, { ...base, hp: 4 })).toEqual({ ...base, hp: 4 });
  });
  it('keeps both sides when they changed different leaves', () => {
    expect(mergeRemote(base, { ...base, wp: 8 }, { ...base, hp: 4, checked: ['Alertness', 'Firearms'] })).toEqual({
      ...base,
      hp: 4,
      wp: 8,
      checked: ['Alertness', 'Firearms'],
    });
  });
  it('keeps the local value when both changed the same leaf', () => {
    expect(mergeRemote(base, { ...base, hp: 10 }, { ...base, hp: 4 })).toEqual({ ...base, hp: 10 });
  });
  it('merges a set both sides changed: each keeps its additions and removals', () => {
    const b = { ...base, checked: ['Alertness', 'Law'] };
    expect(mergeRemote(b, { ...b, checked: ['Alertness', 'Law', 'Search'] }, { ...b, checked: ['Law', 'Firearms'] }, ['checked'])).toEqual({
      ...b,
      checked: ['Law', 'Search', 'Firearms'],
    });
  });
  it('merges inside nested objects and drops removed keys', () => {
    const b = { advance: { Law: 1, Drive: 2 }, spent: { rest: false, sleep: false } };
    expect(
      mergeRemote(b, { ...b, spent: { rest: true, sleep: false } }, { ...b, advance: { Law: 1 }, spent: { rest: false, sleep: true } }),
    ).toEqual({ advance: { Law: 1 }, spent: { rest: true, sleep: true } });
  });
  it('keeps the local change when the remote one replaced the whole branch it sits in', () => {
    const b = { sheet: { hp: 3, wp: 4 } };
    expect(mergeRemote(b, { sheet: { hp: 2, wp: 4 } }, { sheet: 'replaced' as never })).toEqual({ sheet: { hp: 2, wp: 4 } });
  });
  it('keeps the local change when it replaced a branch the remote one changed inside', () => {
    const b = { sheet: { hp: 3, wp: 4 } };
    expect(mergeRemote(b, { sheet: 'replaced' as never }, { sheet: { hp: 3, wp: 9 } })).toEqual({ sheet: 'replaced' });
  });
  it('takes the remote additions to a set the local value does not have', () => {
    expect(mergeRemote({ checked: ['a'] }, { checked: undefined as never }, { checked: ['a', 'b'] }, ['checked'])).toEqual({
      checked: ['b'],
    });
  });
  it('does not touch a set nobody changed', () => {
    const b = { checked: ['a'] };
    expect(mergeRemote(b, { ...b }, { ...b }, ['checked'])).toEqual(b);
  });
});

describe('trackSaves', () => {
  /** A write the test settles by hand. */
  const pending = () => {
    let resolve!: () => void, reject!: (e: Error) => void;
    const promise = new Promise<void>((ok, bad) => {
      resolve = ok;
      reject = bad;
    });
    return { write: () => promise, resolve, reject: () => reject(new Error('denied')) };
  };

  it('diffs against what was read, then against what was last sent', async () => {
    const t = trackSaves();
    expect(t.base('k')).toBeUndefined();
    t.read('k', 1);
    const sent = t.send('k', 2, async () => 'ok');
    expect(t.base('k')).toBe(2); // before the server answers
    expect(await sent).toBe('ok');
    expect(t.base('k')).toBe(2);
    t.read('k', undefined);
    expect(t.base('k')).toBeUndefined();
  });

  it('goes back to the oldest rejected base when sends overlap, whichever is refused first', async () => {
    for (const order of [
      [0, 1],
      [1, 0],
    ]) {
      const t = trackSaves();
      t.read('k', 'read');
      const w = [pending(), pending()];
      const sent = [t.send('k', 'first', w[0]!.write), t.send('k', 'second', w[1]!.write)];
      for (const i of order) {
        w[i]!.reject();
        await expect(sent[i]).rejects.toThrow('denied');
      }
      expect(t.base('k')).toBe('read');
    }
  });

  it('resends a refused write even when a later one succeeded', async () => {
    const t = trackSaves();
    t.read('k', 'read');
    const [a, b] = [pending(), pending()];
    const [first, second] = [t.send('k', 'first', a.write), t.send('k', 'second', b.write)];
    a.reject();
    await expect(first).rejects.toThrow();
    b.resolve();
    await second;
    expect(t.base('k')).toBe('read');
  });

  it('leaves a newer read alone when an older send is refused', async () => {
    const t = trackSaves();
    const w = pending();
    const sent = t.send('k', 'mine', w.write);
    t.read('k', 'theirs');
    w.reject();
    await expect(sent).rejects.toThrow();
    expect(t.base('k')).toBe('theirs');
  });

  it('a refused first send leaves nothing known, and a write that throws before it is sent moves nothing', async () => {
    const t = trackSaves();
    await expect(t.send('k', 1, () => Promise.reject(new Error('denied')))).rejects.toThrow();
    expect(t.base('k')).toBeUndefined();
    t.read('k', 1);
    expect(() =>
      t.send('k', 2, () => {
        throw new Error('bad data');
      }),
    ).toThrow('bad data');
    expect(t.base('k')).toBe(1);
  });
});

it('does not take the key order inside an array for a change: Firestore gives the keys back sorted', () => {
  const [sent, stored] = [{ items: [{ text: 'Rope', at: { y: 1, x: 2 } }] }, { items: [{ at: { x: 2, y: 1 }, text: 'Rope' }] }];
  expect(diffPaths(sent, stored)).toEqual([]);
  expect(diffPaths(sent, { items: [{ at: { x: 1, y: 2 }, text: 'Rope' }] })).toHaveLength(1);
});
