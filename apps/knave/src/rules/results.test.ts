// Every expectation cites the Knave 2e page it comes from.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newCharacter, type Character } from '@/model/character';
import { freeRoll, levelUp, rollCheck } from './results';

afterEach(() => vi.restoreAllMocks());
/** Every die comes up with this share of its faces: 0 is a 1, 0.999 is the top. */
const dice = (share: number) => vi.spyOn(Math, 'random').mockReturnValue(share);
const hero: Character = { ...newCharacter(), abilities: { str: 2, dex: 0, con: 0, int: 0, wis: 0, cha: 10 }, hp: 3, hpMax: 5 };
/** What the page does with `change`. */
const after = (c: Character, change?: (draft: Character) => void) => {
  const draft = structuredClone(c);
  change?.(draft);
  return draft;
};

describe('rollCheck (pp. 6-7, 20)', () => {
  it('adds the ability to a d20', () => {
    dice(0.999);
    expect(rollCheck(hero, { ability: 'str', edge: 0, attack: false, target: 16 })).toMatchObject({ label: 'Check (STR)', total: 22 });
  });
  it('rolls without an ability', () => {
    dice(0);
    expect(rollCheck(hero, { ability: 'none', edge: 5, attack: true, target: 12 })).toMatchObject({ label: 'Attack', total: 6 });
  });
});

describe('freeRoll', () => {
  it('rolls the notation', () => {
    dice(0.999);
    expect(freeRoll('2d6+1')).toMatchObject({ label: '2d6+1', total: 13 });
  });
  it.each(['nope', '99999999+1'])('gives an error no total, so it is not logged: %s', (bad) => {
    const r = freeRoll(bad);
    expect(r.label).toBe('Dice');
    expect(r.total).toBeUndefined();
  });
});

describe('levelUp (p. 6)', () => {
  it('adds a level, raises the picks and takes the new roll of hit points', () => {
    dice(0.999);
    const r = levelUp(hero, ['str', 'dex', 'cha']);
    expect(r.total).toBeUndefined();
    expect(r.detail).toBe('maximum HP 5 → 12');
    expect(after(hero, r.change)).toMatchObject({ level: 2, hpMax: 12, hp: 3, abilities: { str: 3, dex: 1, cha: 10 } });
  });
  it('adds 1 to the maximum when the roll is not above it, the same on each run of the change', () => {
    dice(0);
    const r = levelUp(hero, []);
    expect(after(hero, r.change).hpMax).toBe(6);
    expect(after(hero, r.change).hpMax).toBe(6);
  });
});
