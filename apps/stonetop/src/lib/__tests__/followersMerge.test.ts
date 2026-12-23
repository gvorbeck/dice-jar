import { describe, expect, it } from 'vitest';
import { patchCharacterData } from '../gameMutations';
import type { Character, FollowerData } from '@/model';

const follower = (id: string, name: string) => ({ id, name }) as FollowerData;
const stored = { data: { playbookFeatures: { followers: [follower('a', 'Ada'), follower('b', 'Bram')] } } } as unknown as Character;
const names = (c: Character) => c.data?.playbookFeatures?.followers?.map((f) => f.name);

describe('a follower save', () => {
  it('leaves the edit another device made to a different follower', () => {
    const patch = { playbookFeatures: { followers: [follower('a', 'Ada the Bold')] } };
    expect(names(patchCharacterData(stored, patch))).toEqual(['Ada the Bold', 'Bram']);
  });

  it('removes the followers it names', () => {
    const patch = { playbookFeatures: { followers: [] }, removedFollowerIds: ['a'] };
    expect(names(patchCharacterData(stored, patch))).toEqual(['Bram']);
  });

  // A follower saved before followers had ids gets a new one at each read, so ids cannot match it.
  it('writes the whole list over followers that have no id', () => {
    const old = { data: { playbookFeatures: { followers: [{ name: 'Ada' } as FollowerData] } } } as unknown as Character;
    const patch = { playbookFeatures: { followers: [follower('new', 'Ada')] } };
    expect(names(patchCharacterData(old, patch))).toEqual(['Ada']);
  });

  it('keeps the order this tab sends, so an Undo returns a follower to its place', () => {
    const patch = { playbookFeatures: { followers: [follower('c', 'Cato')] }, followerOrder: ['c', 'a'] };
    expect(names(patchCharacterData(stored, patch))).toEqual(['Cato', 'Ada', 'Bram']);
    expect(patchCharacterData(stored, patch).data).not.toHaveProperty('followerOrder');
  });
});
