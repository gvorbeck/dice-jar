// The pages are those of the Barebones Edition, if no other book is named.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_SILVER, newCharacter, type Character } from '@/model/character';
import type { Result } from '@dice-jar/app';
import {
  attack,
  better,
  broken,
  dailyPowers,
  damage,
  freeRoll,
  infection,
  isArmored,
  newFlesh,
  newGear,
  regainOmens,
  rest,
  takeDamage,
  test as rollTest,
} from './results';

afterEach(() => vi.restoreAllMocks());
/** Every die comes up with this share of its faces: 0 is a 1, 0.999 is the top. */
const dice = (share: number) => vi.spyOn(Math, 'random').mockReturnValue(share);
const wretch = (over: Partial<Character> = {}): Character => ({ ...newCharacter(), hp: 5, hpMax: 8, ...over });
/** What the page does with `change`. */
const after = (c: Character, { change }: Result<Character>) => {
  const draft = structuredClone(c);
  change?.(draft);
  return draft;
};
const SWORD = { name: 'Sword', note: 'd6' };
const SHIELD = { name: 'Shield', note: '' };

describe('tests and attacks (pp. 28-31)', () => {
  it('colors a crit, a fumble, a success and a failure', () => {
    dice(0.999);
    expect(rollTest(wretch(), 'melee', 'str')).toMatchObject({ total: 20, tone: 'crit' });
    expect(rollTest(wretch(), 'test', 'str')).toMatchObject({ total: 20, tone: 'success' }); // only an attack or a defence can crit
    dice(0);
    expect(rollTest(wretch(), 'melee', 'str')).toMatchObject({ total: 1, tone: 'fumble' });
    dice(0.7); // a 15
    expect(rollTest(wretch(), 'test', 'str')).toMatchObject({ total: 15, tone: 'success' });
    dice(0.4); // a 9
    expect(rollTest(wretch(), 'test', 'str')).toMatchObject({ total: 9, tone: 'failure' });
  });
  it('attacks with Strength in melee and with Presence at range', () => {
    const c = wretch({ abilities: { str: 1, agi: 0, pre: 3, tou: 0 } });
    dice(0.5); // an 11
    expect(attack(c, SWORD)).toMatchObject({ total: 12 });
    expect(attack(c, SWORD).label).toContain('Sword');
    expect(attack(c, { name: 'Bow', note: 'd6, 10 arrows' })).toMatchObject({ total: 14 });
  });
  it('rolls the damage of the weapon', () => {
    dice(0.999);
    expect(damage(SWORD)).toMatchObject({ label: 'Damage with Sword', total: 6 });
  });
});

describe('freeRoll', () => {
  it('rolls the dice, or says why not', () => {
    dice(0.999);
    expect(freeRoll('2d6')).toMatchObject({ label: '2d6', total: 12 });
    expect(freeRoll('sword')).toEqual(expect.any(String));
  });
  it('refuses a total that the log cannot hold', () => {
    dice(0.999);
    expect(freeRoll('d6+99999999')).toEqual(expect.any(String));
  });
});

describe('hit points (pp. 23, 29, 31)', () => {
  it('takes the whole damage without armor, and stops at -99', () => {
    const c = wretch();
    expect(isArmored(c)).toBe(false);
    expect(after(c, takeDamage(c, 3, true)).hp).toBe(2);
    const dead = takeDamage(c, 500, true);
    expect(dead.detail).toContain('HP -99 of 8');
    expect(after(c, dead).hp).toBe(-99);
  });
  it('soaks 1 with a shield, or nothing when the player says so', () => {
    const c = wretch({ items: [SHIELD] });
    expect(isArmored(c)).toBe(true);
    expect(after(c, takeDamage(c, 3, true)).hp).toBe(3);
    expect(after(c, takeDamage(c, 3, false)).hp).toBe(2);
  });
  it('soaks with armor', () => {
    dice(0.999);
    const c = wretch({ armor: 1, armorTier: 1 }); // light armor: d2
    expect(after(c, takeDamage(c, 3, true)).hp).toBe(4);
  });
  it('heals d4 or d6, never above the maximum', () => {
    dice(0);
    expect(after(wretch(), rest(wretch(), 'breather', 'Breather')).hp).toBe(6);
    dice(0.999);
    expect(rest(wretch(), 'sleep', "Night's sleep")).toMatchObject({ total: 6, detail: 'd6 6: HP 8 of 8' });
    expect(after(wretch(), rest(wretch(), 'sleep', "Night's sleep")).hp).toBe(8);
  });
  it('loses d6 a day to an infection', () => {
    dice(0.999);
    expect(after(wretch(), infection()).hp).toBe(-1);
  });
  it('wakes or dies after a roll on Broken', () => {
    const c = wretch({ hp: 0 });
    dice(0);
    expect(after(c, broken(c)).hp).toBe(1);
    dice(0.999);
    expect(after(c, broken(c)).hp).toBeLessThan(0);
    dice(0.5); // bleeding: the hit points stay
    expect(after(c, broken(c)).hp).toBe(0);
  });
});

describe('the day (pp. 34, 37)', () => {
  it('regains Omens with the die of the class', () => {
    dice(0.999);
    expect(after(wretch(), regainOmens(wretch())).omens).toBe(2); // classless: d2
  });
  it('gives Presence + d4 Powers', () => {
    dice(0.999);
    const c = wretch({ abilities: { str: 0, agi: 0, pre: 2, tou: 0 } });
    expect(after(c, dailyPowers(c)).powers).toBe(6);
  });
});

describe('better (p. 33)', () => {
  it('gives the same result each time the change runs, and tells each change', () => {
    dice(0.999);
    const c = wretch();
    const { result, changes } = better(c);
    expect(after(c, result)).toEqual(after(c, result));
    expect(after(c, result).hpMax).toBe(result.total);
    expect(changes[0]).toMatch(/^Max HP/);
  });
  it('adds the find, with silver up to the limit of the sheet', () => {
    const finds = [0, 0.2, 0.35, 0.5, 0.7, 0.9, 0.999].map((share) => {
      dice(share);
      const c = wretch({ silver: MAX_SILVER });
      const d = after(c, better(c).result);
      expect(d.silver).toBe(MAX_SILVER);
      return d.items.length;
    });
    expect(new Set(finds)).toEqual(new Set([0, 1]));
  });
});

describe('the creator (pp. 21-23, 27)', () => {
  it('rolls new flesh and drops the gear, because its counts came from the old Presence', () => {
    const f = newFlesh(wretch({ items: [SWORD], silver: 30 }), ['str', 'agi']);
    expect(f).toMatchObject({ hp: f.hpMax, items: [], silver: 0, armor: 0 });
    expect(f.hpMax).toBeGreaterThanOrEqual(1);
  });
  it('rolls gear, and keeps the Omens when the Omen die is the same', () => {
    const g = newGear(wretch({ omens: 1 }));
    expect(g).toMatchObject({ omens: 1, armorTier: g.armor });
    expect(g.silver).toBeGreaterThan(0);
  });
  it('rolls the Omens again when a feature changes the die (Feretory p. 60)', () => {
    const fifty = Array.from({ length: 50 }, () => newGear(wretch({ classId: 'pale-one', omens: 99 })));
    expect(fifty.some((g) => g.omens !== 99)).toBe(true);
    expect(fifty.some((g) => g.omens === 99)).toBe(true);
  });
});
