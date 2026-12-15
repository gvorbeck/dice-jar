import { clamp } from '@dice-jar/clamp';
import { roll } from '@dice-jar/dice';
import type { Character } from '@/model/character';
import { classById, SAVES, STATS, type Save, type Stat } from './data/classes';
import { INJURIES, type InjuryType } from './data/injuries';
import { LOADOUTS } from './data/loadouts';
import { BONUS, skillByName, SKILLS, type Rank } from './data/skills';
import { WEAPONS } from './data/weapons';

// Every rule here cites its page in the Mothership Player's Survival Guide (PSG).

type Rng = () => number;
const d = (dice: string, rng: Rng) => roll(dice, rng).total;
const each = <K extends string>(keys: readonly K[], f: () => number) => Object.fromEntries(keys.map((k) => [k, f()])) as Record<K, number>;

/** p. 4: 2d10+25 for each Stat. */
export const rollStats = (rng: Rng = Math.random) => each(STATS, () => d('2d10+25', rng));
/** p. 4: 2d10+10 for each Save. */
export const rollSaves = (rng: Rng = Math.random) => each(SAVES, () => d('2d10+10', rng));
/** p. 5: 1d10+10 for Maximum Health. */
export const rollHealth = (rng: Rng = Math.random) => d('1d10+10', rng);
/** p. 5: 2d10 × 10 starting Credits. */
export const rollCredits = (rng: Rng = Math.random) => d('2d10', rng) * 10;
/** A row of a d10 table (loadouts, p. 7), read 00-09. */
export const rollD10Row = (rng: Rng = Math.random) => d('1d10', rng) - 1;
/** A row of a d100 table (trinkets p. 8, patches p. 9), read 00-99. */
export const rollD100Row = (rng: Rng = Math.random) => d('1d100', rng) - 1;

export const classOf = (c: Character) => classById(c.className);

/** p. 4: a Stat is its roll plus the class's adjustment, and the picked Stat takes the Android's -10 or the Scientist's +5. 0 until rolled. */
export const stat = (c: Character, s: Stat) => {
  const k = classOf(c);
  return c.stats[s] && c.stats[s] + (k?.stats[s] ?? 0) + (k?.pick && c.pick === s ? k.pick : 0);
};
/** p. 4: a Save is its roll plus the class's adjustment. 0 until rolled. */
export const save = (c: Character, s: Save) => c.saves[s] && c.saves[s] + (classOf(c)?.saves[s] ?? 0);

/** p. 4: 2 Maximum Wounds, 3 for Marines and Androids. */
export const maxWounds = (c: Character) => classOf(c)?.maxWounds ?? 2;
/** p. 28.2: at Maximum Wounds the character makes a Death Save. */
export const atMaxWounds = (c: Character) => c.wounds >= maxWounds(c);

/** p. 20: Stress runs from Minimum Stress up to 20. */
// shortcut: the sheet drops Stress past 20, and the log tells the player what to lower (p. 20.1), upgrade when the sheet asks which Stat or Save.
export const clampStress = (c: Character, v: number) => clamp(v, c.minStress, 20);

/** p. 4: a new class clears what the old one chose (its Stat pick, bonus skills and loadout), and Wounds stay within its Maximum Wounds. */
export const pickClass = (d: Character, id: Character['className']) => {
  if (d.className === id) return;
  d.className = id;
  d.pick = '';
  d.skills = [];
  d.path = 0;
  d.loadout = -1;
  d.gear = [];
  d.stimpaks = 0;
  d.wounds = Math.min(d.wounds, maxWounds(d));
};

/** p. 5: the class's own skills. */
export const classSkills = (c: Character) => classOf(c)?.skills ?? [];
/** p. 22: the bonus a skill adds to a Stat or Save. */
export const skillBonus = (name: string) => {
  const s = skillByName(name);
  return s ? BONUS[s.rank] : 0;
};
/** p. 5: an Expert or Master skill needs at least one of its prerequisites. */
export const isOpen = (name: string, have: readonly string[]) => {
  const s = skillByName(name);
  return !!s && (s.rank === 1 || s.from.some((f) => have.includes(f)));
};
/** p. 5: how many bonus skills of each rank are still to pick on the chosen path. */
export const leftToPick = (c: Character): [number, number, number] => {
  const k = classOf(c);
  const need = (k?.paths[c.path] ?? k?.paths[0])?.need ?? [0, 0, 0];
  const count = (r: Rank) => c.skills.filter((n) => skillByName(n)?.rank === r).length;
  return [need[0] - count(1), need[1] - count(2), need[2] - count(3)];
};
/** Adds a bonus skill, or takes it away with every pick that needed it. */
export const togglePick = (c: Character, name: string) => {
  if (!c.skills.includes(name)) return [...c.skills, name];
  let next = c.skills.filter((n) => n !== name);
  for (let pass = 0; pass < 2; pass++) next = next.filter((n) => isOpen(n, [...classSkills(c), ...next]));
  return next;
};
/** Skills sorted by rank, for the creator's columns. */
export const skillsOfRank = (r: Rank) => SKILLS.filter((s) => s.rank === r);

/** p. 7: the loadout rolled for the class, armor first. */
/** Rows the Loadout list always shows: the longest loadout, so a roll never changes its height. */
export const LOADOUT_ROWS = Math.max(...Object.values(LOADOUTS).flatMap((rows) => rows.map((r) => r.length)));
export const loadoutItems = (c: Character): readonly string[] => (c.className && c.loadout >= 0 ? LOADOUTS[c.className][c.loadout]! : []);
/** p. 29: a row of the Wound table, its severity, and the Minimum Stress an awesome scar adds. */
export const injuryAt = (type: InjuryType, row: number) => ({
  text: INJURIES[type][row]!,
  severity: row === 0 ? 'FLESH WOUND' : row < 5 ? 'MINOR INJURY' : row < 7 ? 'MAJOR INJURY' : row < 9 ? 'LETHAL INJURY' : 'FATAL INJURY',
  minStress: INJURIES[type][row]!.includes('+1 Minimum Stress') ? 1 : 0,
});
/** The armor is the item with Armor Points. */
export const isArmor = (item: string) => /\(AP \d+\)/.test(item);
/** The kit a rolled loadout starts as: the items, with Stimpaks left to their own count. */
export const gearFrom = (items: readonly string[]) => items.filter((item) => !item.startsWith('Stimpak'));
/** The armor's Armor Points, as the loadout writes them: "Vaccsuit (AP 3)". */
export const armorPoints = (items: readonly string[]) => Number(/\(AP (\d+)\)/.exec(items.find(isArmor) ?? '')?.[1] ?? 0);
/** p. 2: Advanced Battle Dress is the only armor with Damage Reduction. */
// shortcut: armor [+] and [-] (Strength [+] and Speed [-] in Advanced Battle Dress, Speed [-] in a Vaccsuit) are left to the player to type, upgrade when armor carries its edges.
export const damageReduction = (items: readonly string[]) => (/^advanced battle dress/i.test(items.find(isArmor) ?? '') ? 3 : 0);
/** The weapons among the items, with their damage (p. 2). */
export const weaponsIn = (items: readonly string[]) =>
  items.flatMap((item) => WEAPONS.filter((w) => item.toLowerCase().startsWith(w.name.toLowerCase())).map((w) => ({ ...w, item })));
/** Stimpaks among the items: "Stimpak" or "Stimpak (x5)". */
export const stimpaksIn = (items: readonly string[]) =>
  items.reduce((n, item) => n + (item.startsWith('Stimpak') ? Number(/\(x(\d+)\)/.exec(item)?.[1] ?? 1) : 0), 0);

/**
 * pp. 18-19: roll 1d100 (00-99) under the target. 90-99 always fails. Doubles are a Critical; 00 is always a Critical Success
 * and 99 always a Critical Failure. A failure gives 1 Stress, and a Critical Failure calls for a Panic Check.
 */
export const check = (target: number, r: number) => {
  const success = r === 0 || (r < target && r < 90);
  return { success, critical: r % 11 === 0 };
};
/** p. 21: roll 1d20; at or under current Stress, the character Panics. */
export const panics = (stress: number, r: number) => r <= stress;

/** p. 28.2: at zero Health, gain a Wound and reset Health to its Maximum less the carryover Damage. At Maximum Wounds, make a Death Save. */
export const takeHealth = (c: Character, to: number) => {
  if (to > 0 || atMaxWounds(c)) return { health: clamp(to, 0, c.healthMax), wounds: c.wounds, wounded: false };
  const max = maxWounds(c);
  let [health, wounds] = [to, c.wounds];
  // Each reset that still leaves Health at zero or less is another Wound.
  while (health <= 0 && wounds < max) [health, wounds] = [c.healthMax + health, wounds + 1];
  return { health: wounds >= max ? 0 : health, wounds, wounded: true };
};

/**
 * p. 11: a stimpak restores 1d10 Health, lowers Stress by 1 and gives [+] for 1d10 minutes.
 * p. 33.3: past the first dose in 24 hours, roll 1d10; under the doses taken, make a Death Save.
 */
export const stimpak = (c: Character, rng: Rng = Math.random) => {
  const heal = d('1d10', rng);
  const doses = c.doses + 1;
  const overdose = doses > 1 ? d('1d10', rng) : null;
  return { heal, doses, overdose, deathSave: overdose !== null && overdose < doses };
};
