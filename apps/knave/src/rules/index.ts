import { roll, shuffle } from '@dice-jar/dice';
import { CAREERS } from './data/careers';
import { SPELLS } from './data/spells';

// Every rule here cites the Knave 2e page it comes from.
import { ABILITIES, MAX_SCORE, START_POINTS, type Ability, type Scores } from './core';

export * from './core';

/** p. 4: each die adds 1 to the ability at its number, so 3-5-5 makes CON 1 and WIS 2. */
export const scoresFromDice = (dice: readonly number[]): Scores => {
  const s: Scores = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  for (const d of dice) s[ABILITIES[d - 1]!]++;
  return s;
};
export const rollScores = () => scoresFromDice(Array.from({ length: START_POINTS }, () => roll('d6').total));

/** p. 6, Leveling Up: XP needed for each level and the title. Hit points are rolled with as many d6 as the level. */
export const LEVELS = [
  { xp: 0, title: 'Wretch' },
  { xp: 2000, title: 'Lowlife' },
  { xp: 4000, title: 'Hoodlum' },
  { xp: 8000, title: 'Fool' },
  { xp: 16000, title: 'Dastard' },
  { xp: 32000, title: 'Cad' },
  { xp: 64000, title: 'Gadabout' },
  { xp: 125000, title: 'Rogue' },
  { xp: 250000, title: 'Jack' },
  { xp: 500000, title: 'Knave' },
] as const;
export const levelFor = (xp: number) => LEVELS.filter((l) => xp >= l.xp).length;

/** p. 6: a new level rolls HP with one more d6; a total not above the last maximum adds 1 to it instead. */
export const rerolledHp = (level: number, lastMax: number) => {
  const total = roll(`${level}d6`).total;
  return total > lastMax ? total : lastMax + 1;
};
/** p. 6: a level adds 1 to three different scores (10 is the most a score can be). */
export const raiseScores = (s: Scores, picks: readonly Ability[]): Scores => {
  const out = { ...s };
  for (const a of new Set(picks)) out[a] = Math.min(MAX_SCORE, out[a] + 1);
  return out;
};

/** The scores a level can still raise. */
export const raisable = (s: Scores) => ABILITIES.filter((a) => s[a] < MAX_SCORE);
/** How many scores this level raises: three, or all that are still below 10. */
export const raiseCount = (s: Scores) => Math.min(3, raisable(s).length);

/** p. 6: the scores a level raises may be picked or random; this picks different ones. */
export const rollPicks = (s: Scores) => shuffle(raisable(s)).slice(0, raiseCount(s));

/** p. 4: the items of these careers, in order. */
export const careerItems = (careers: readonly string[]) => careers.flatMap((n) => CAREERS.find((c) => c.name === n)?.items ?? []);
/** p. 4: "you gain those careers' items". Swapping a career takes its items back out and puts the new one's in; the rest of the gear is left alone. */
export const withCareerItems = <T extends { name: string }>(
  items: readonly T[],
  before: readonly string[],
  after: readonly string[],
  make: (name: string) => T,
) => {
  const kept = [...items];
  for (const name of careerItems(before.filter((c) => !after.includes(c)))) {
    const i = kept.findIndex((x) => x.name === name);
    if (i >= 0) kept.splice(i, 1);
  }
  return [...kept, ...careerItems(after.filter((c) => !before.includes(c))).map(make)];
};
/** For each name in order, whether the gear holds a copy for it: a name listed twice needs two copies. */
export const carried = (names: readonly string[], items: readonly { name: string }[]) =>
  names.map((n, i) => items.filter((x) => x.name === n).length > names.slice(0, i).filter((m) => m === n).length);
/** The careers after choosing `name` for slot `i`; an empty name clears that slot and the ones after it. */
export const withCareer = (careers: readonly string[], i: number, name: string) =>
  name ? Object.assign([...careers], { [i]: name }) : careers.slice(0, i);

/** pp. 4-5: careers and spell books are rolled on d100, and a roll of 00 is 100. */
export const rollCareer = (taken: readonly string[] = []) => {
  let career;
  // Not the book's rule: a repeat gains nothing, so this app rolls again.
  do career = CAREERS[roll('d100').total - 1]!;
  while (taken.includes(career.name));
  return career;
};
export const rollSpell = () => SPELLS[roll('d100').total - 1]!;
export const rollCoins = () => roll('3d6*10').total; // p. 4
export const rollHp = () => roll('d6').total; // p. 4

/** p. 38: armor pieces, 1 slot and 1 AP each. */
export const ARMOR_PIECES = ['Shield', 'Helmet', 'Gambeson', 'Mail shirt', 'Breastplate', 'Arm plate', 'Leg plate'] as const;
/** p. 38: weapons by kind, with slots and damage. */
export const WEAPONS = [
  { kind: 'One-handed weapon', slots: 1, damage: 'd6' },
  { kind: 'Two-handed weapon', slots: 2, damage: 'd8' },
  { kind: 'Sling', slots: 1, damage: 'd4' },
  { kind: 'Bow', slots: 2, damage: 'd6' },
] as const;
/** p. 4: starting gear besides careers, armor and weapons. One slot each (p. 6: small items that fit in a hand share one). */
export const STARTING_GEAR = ['2 rations', "50' rope", '2 torches', 'Quiver of 20 arrows'] as const;
