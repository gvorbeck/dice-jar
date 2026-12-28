import { roll, rollNotation } from '@dice-jar/dice';
import type { Result } from '@dice-jar/app';
import { MAX_TOTAL } from '@dice-jar/firebase/limits';
import { MAX_ITEMS, MAX_SILVER, type Character } from '@/model/character';
import {
  DEFAULT_DR,
  REST,
  betterChanges,
  getBetter,
  healed,
  isRanged,
  isShield,
  omenDie,
  rollAbilities,
  rollBroken,
  rollGear,
  rollHp,
  rollHurt,
  rollOmens,
  rollPowers,
  rollTest,
  signed,
  weaponDice,
  weaponDr,
  type Ability,
  type Item,
  type RollKind,
} from '@/rules';

// What each button of the sheet does: the dice, the line for the log and the change to the character.

const MIN_HP = -99;
type R = Result<Character>;

export const test = (c: Character, kind: RollKind, ability: Ability, base = DEFAULT_DR, what = ''): R => {
  const { label, detail, total, success, crit, fumble } = rollTest(c, kind, ability, base, what);
  return { label, detail, total, tone: crit ? 'crit' : fumble ? 'fumble' : success ? 'success' : 'failure' };
};
export const attack = (c: Character, w: Item) =>
  test(c, isRanged(w) ? 'ranged' : 'melee', isRanged(w) ? 'pre' : 'str', weaponDr(w), w.name);
export const damage = (w: Item): R => {
  const r = roll(weaponDice(w)!);
  return { label: `Damage with ${w.name}`, detail: `${r.notation} ${r.breakdown} = ${r.total}`, total: r.total };
};
/** Any dice, or the reason that the text is not a roll. */
export const freeRoll = (dice: string): R | string => {
  const r = rollNotation(dice);
  if (!r.ok) return r.error;
  const { notation, breakdown, total } = r.outcome;
  return Math.abs(total) > MAX_TOTAL ? 'That total is too large to log.' : { label: notation, detail: `${breakdown} = ${total}`, total };
};

const lose = (n: number) => (c: Character) => void (c.hp = Math.max(MIN_HP, c.hp - n));
export const isArmored = (c: Character) => c.armorTier > 0 || c.items.some(isShield);
export const takeDamage = (c: Character, n: number, soak: boolean): R => {
  const hurt = soak && isArmored(c) ? rollHurt(n, c.armorTier, c.items.some(isShield)) : { taken: n, detail: `${n}` };
  const hp = Math.max(MIN_HP, c.hp - hurt.taken);
  return { label: 'Took damage', detail: `${hurt.detail}: HP ${hp} of ${c.hpMax}`, total: hurt.taken, change: lose(hurt.taken) };
};
export const rest = (c: Character, kind: keyof typeof REST, label: string): R => {
  const n = roll(REST[kind]).total;
  const hp = healed(c.hp, c.hpMax, n);
  return { label, detail: `${REST[kind]} ${n}: HP ${hp} of ${c.hpMax}`, total: n, change: (d) => void (d.hp = healed(d.hp, d.hpMax, n)) };
};
export const infection = (): R => {
  const n = roll('d6').total;
  return { label: 'Infection', detail: `loses d6 ${n} HP for the day`, total: n, change: lose(n) };
};
export const broken = (c: Character): R => {
  const { text, hp } = rollBroken(c.hpMax);
  return { label: 'Broken', detail: text, total: hp ?? 0, change: (d) => void (d.hp = hp ?? d.hp) };
};
export const regainOmens = (c: Character): R => {
  const n = rollOmens(c.classId, c.features);
  return { label: 'Omens regained', detail: `${omenDie(c.classId, c.features)} ${n}`, total: n, change: (d) => void (d.omens = n) };
};
export const dailyPowers = (c: Character): R => {
  const n = rollPowers(c.abilities.pre);
  return {
    label: 'Powers for the day',
    detail: `Presence ${signed(c.abilities.pre)} + d4 = ${n}`,
    total: n,
    change: (d) => void (d.powers = n),
  };
};
/** `changes`: a sentence for each change, for the player to read. */
export const better = (c: Character): { result: R; changes: string[] } => {
  const got = getBetter(c, MAX_ITEMS);
  const { hpMax, abilities, silver, item, lines } = got;
  const change = (d: Character) => {
    Object.assign(d, { hpMax, abilities, silver: Math.min(MAX_SILVER, d.silver + silver) });
    if (item) d.items.push(item);
  };
  return { result: { label: 'Getting better', detail: lines.join('; '), total: hpMax, change }, changes: betterChanges(c, got) };
};

/** Abilities, hit points and Omens. The counts of the gear came from the old Presence, so the gear goes. */
export const newFlesh = (c: Character, best: readonly Ability[]) => {
  const abilities = rollAbilities(c.classId, best);
  const hp = rollHp(c.classId, abilities.tou);
  return { abilities, hp, hpMax: hp, omens: rollOmens(c.classId), silver: 0, food: 0, items: [], features: [], armor: 0, armorTier: 0 };
};
/** The equipment. A blessing among it can change the Omen die (Feretory p. 60). */
export const newGear = (c: Character) => {
  const g = rollGear(c.classId, c.abilities.pre);
  const omens = omenDie(c.classId, g.features) === omenDie(c.classId, c.features) ? c.omens : rollOmens(c.classId, g.features);
  return { ...g, armorTier: g.armor, omens };
};
