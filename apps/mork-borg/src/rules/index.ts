import { clamp } from '@dice-jar/clamp';
import { roll } from '@dice-jar/dice';
import { classById, type AbilityKey } from './data/classes';
import { SALT, type PastTable } from './data/salt';
import { ARMOR, CONTAINERS, GEAR_A, GEAR_B, NAMES, SACRED_SCROLLS, TABLETS, UNCLEAN_SCROLLS, WEAPONS, type GearRow } from './data/tables';

// Every rule here cites its book and page; "p." alone is Mörk Borg Barebones Edition.

export const ABILITIES = ['str', 'agi', 'pre', 'tou'] as const satisfies readonly AbilityKey[];
export type Ability = AbilityKey;
export type Scores = Record<Ability, number>;
export const ABILITY_NAMES: Record<Ability, string> = { str: 'Strength', agi: 'Agility', pre: 'Presence', tou: 'Toughness' };
/** p. 27: improved abilities never exceed +6 or drop below −3. Class powers can push one lower (Heretic p. 14: down to −6). */
export const MAX_ABILITY = 6;
export const MIN_ABILITY = -6;

const d = (dice: string) => roll(dice).total;
const pick = <T>(list: readonly T[]) => list[d(`d${list.length}`) - 1]!;

/** p. 21: playing without a class. */
export const CLASSLESS = { name: 'Classless', silver: '2d6*10', omens: 'd2', hp: 'd8' } as const;
const basics = (id: string) => classById(id) ?? CLASSLESS;

/** p. 27: the 3d6 total read on the ability table. */
export const abilityFor = (score: number) =>
  score <= 4 ? -3 : score <= 6 ? -2 : score <= 8 ? -1 : score <= 12 ? 0 : score <= 14 ? 1 : score <= 16 ? 2 : 3;

/**
 * p. 27: 3d6 on the table for each ability; a class adds to the dice (pp. 46-57) or to the result (Feretory p. 60).
 * Without a class, two abilities of the player's choice roll 4d6 and drop the lowest.
 */
export const rollAbilities = (id: string, best: readonly Ability[] = []): Scores => {
  const cls = classById(id);
  const out = {} as Scores;
  for (const a of ABILITIES) {
    const dice = !cls && best.includes(a) ? '4d6dl1' : '3d6';
    const n = abilityFor(d(dice) + (cls?.dice?.[a] ?? 0)) + (cls?.shift?.[a] ?? 0);
    out[a] = clamp(n, MIN_ABILITY, MAX_ABILITY);
  }
  return out;
};

/** p. 29: Toughness + the class's die (d8 without one), never below 1. */
export const rollHp = (id: string, tou: number) => Math.max(1, tou + d(basics(id).hp));
/** p. 37: d2 Omens without a class; each class names its die, and a Pale One's blessing can replace it (Feretory p. 60). Also what is regained after six hours' rest once they run out. */
export const omenDie = (id: string, features: readonly string[] = []) =>
  classById(id)?.table?.rows.find((r) => r.omens && features.includes(r.name))?.omens ?? basics(id).omens;
export const rollOmens = (id: string, features: readonly string[] = []) => d(omenDie(id, features));
/** p. 34: Presence + d4 uses of Powers each morning. */
export const rollPowers = (pre: number) => Math.max(0, pre + d('d4'));

/** p. 2, or the class's own names (Salt, Spit and Silver). */
export const rollName = (id = '') => {
  const own = SALT[id]?.names;
  return own ? pick(own) : NAMES[d('d6') - 1]![d('d8') - 1]!;
};

export interface Item {
  name: string;
  note: string;
}
const scroll = (kind: 'unclean' | 'sacred'): Item => ({
  name: `${kind === 'unclean' ? 'Unclean' : 'Sacred'} scroll: ${pick(kind === 'unclean' ? UNCLEAN_SCROLLS : SACRED_SCROLLS)}`,
  note: '',
});
export const isScroll = (i: Item) => /^(Unclean|Sacred) scroll: /.test(i.name);

/** One row of a starting gear table; a class that can't read rolls again on a scroll (p. 46). */
const rollRow = (table: readonly GearRow[], pre: number, illiterate: boolean): Item => {
  let row;
  do row = pick(table);
  while (illiterate && typeof row === 'string');
  return typeof row === 'string' ? scroll(row) : row(pre, d);
};
/** `count` different rows of a class's own table. */
const distinct = <T>(rows: readonly T[], count: number) => {
  const out = new Set<T>();
  while (out.size < Math.min(count, rows.length)) out.add(pick(rows));
  return [...out];
};

export interface Gear {
  silver: number;
  /** Days of food (p. 21). */
  food: number;
  items: Item[];
  /** The armor's tier (p. 23): 0 none, 1 light, 2 medium, 3 heavy. */
  armor: number;
  features: string[];
}

/** pp. 21-23 with the class's own rolls: silver, food, a container, two items, a weapon and armor; a scroll among them shrinks the weapon and armor dice */
export function rollGear(id: string, pre: number): Gear {
  const cls = classById(id);
  const food = d('d4');
  const items: Item[] = [{ name: 'Waterskin', note: '' }];
  const container = pick(CONTAINERS);
  if (container) items.push({ name: container, note: '' });
  items.push(rollRow(GEAR_A, pre, !!cls?.illiterate), rollRow(GEAR_B, pre, !!cls?.illiterate));
  if (cls?.scrolls)
    for (let i = d(cls.scrolls.count); i > 0; i--)
      items.push(scroll(cls.scrolls.kind === 'random' ? pick(['unclean', 'sacred'] as const) : 'unclean'));
  if (cls?.tablet) items.push({ name: `Tablet of Ochre Obscurity: ${pick(TABLETS)}`, note: 'used like a scroll' });
  const rows = cls?.table ? distinct(cls.table.rows, cls.table.count) : [];
  for (const r of rows) if (r.item) items.push({ name: r.item === true ? r.name : r.item, note: r.note ?? '' });

  const scrolls = items.some(isScroll);
  const w = WEAPONS[d(cls?.weapon ?? (scrolls ? 'd6' : 'd10')) - 1]!;
  items.push({ name: w.name, note: 'ammo' in w ? `${w.damage}, ${pre + 10} ${w.ammo}` : w.damage });
  let armor = 0;
  if (cls?.armor !== null && !rows.some((r) => r.noArmor)) {
    do armor = d(cls?.armor ?? (scrolls ? 'd2' : 'd4')) - 1;
    while (cls?.noHeavy && armor === 3); // p. 52
  }
  return { silver: d(basics(id).silver), food, items, armor, features: rows.map((r) => r.name) };
}

/**
 * p. 21: a backpack holds 7 normal-sized items, a sack 10. We read that as room on top of the Strength + 8 that p. 28 carries
 * without a problem, the container itself taking none.
 */
// shortcut: our reading, since the book doesn't say how the two meet; change ROOM or capacity if a table reads it otherwise.
const ROOM: readonly [RegExp, number][] = [
  [/^Backpack\b/, 7],
  [/^Sack\b/, 10],
];
export const roomOf = (i: Item) => ROOM.find(([re]) => re.test(i.name))?.[1] ?? 0;
const room = (items: readonly Item[]) => items.reduce((n, i) => n + roomOf(i), 0);
/** Salt, Spit and Silver's tables for this class; none for the others. */
export const pastTables = (id: string): readonly PastTable[] => SALT[id]?.tables ?? [];
/** One table's roll: as many different rows as it asks for. */
export const rollPast = (t: PastTable) => distinct(t.rows, t.count ?? 1);
const SEP = ' · ';
const lineOf = (lines: readonly string[], t: PastTable) => lines.find((l) => l.startsWith(`${t.label}: `));
/** The answers the sheet holds for a table, one per roll, '' where none is given yet. */
export const pastAnswers = (lines: readonly string[], t: PastTable) => {
  const got =
    lineOf(lines, t)
      ?.slice(t.label.length + 2)
      .split(SEP) ?? [];
  return Array.from({ length: t.count ?? 1 }, (_, k) => got[k] ?? '');
};
// An answer that is a thing you carry becomes an item's name, which the sheet saves at 100 characters at most.
// It equals MAX_LINE in model/character.ts, which imports this file, so it can't be imported here; the tests keep the two equal.
const ITEM_NAME_MAX = 100;
/** The longest one answer may be, so the table's whole line stays under the 200 characters the sheet allows for it (and a name under 100 for a thing you carry). */
export const pastMax = (t: PastTable) => {
  const n = t.count ?? 1;
  const line = Math.floor((200 - t.label.length - 2 - SEP.length * (n - 1)) / n);
  return t.item ? Math.min(line, ITEM_NAME_MAX) : line;
};
/** The things the past says you carry, for putting back after the gear is rolled again. */
export const pastItems = (id: string, lines: readonly string[]): Item[] =>
  pastTables(id)
    .filter((t) => t.item)
    .flatMap((t) => pastAnswers(lines, t).filter(Boolean))
    .map((name) => ({ name, note: '' }));
/**
 * The sheet's past with one table's answers replaced, one line per table in the book's order ("Army: The starving High Guard of
 * Grift"). An answer that is a thing you carry renames, adds or drops that thing in the gear too.
 */
export function withPast(
  c: { classId: string; background: readonly string[]; items: readonly Item[] },
  t: PastTable,
  answers: readonly string[],
  // The most things the sheet can hold: a new thing is left out once the gear is that long (the sheet's save would be refused).
  maxItems = Infinity,
) {
  // A typed separator would split the answer in two, and a line break would split the sheet's line. A pasted answer is cut to what fits.
  const next = answers.map((a) =>
    a
      .replaceAll(SEP, ' ')
      .replace(/\s*\n\s*/g, ' ')
      .slice(0, pastMax(t)),
  );
  const items = [...c.items];
  if (t.item)
    pastAnswers(c.background, t).forEach((old, k) => {
      const now = next[k] ?? '';
      const i = old ? items.findIndex((x) => x.name === old) : -1;
      if (i >= 0 && now) items[i] = { ...items[i]!, name: now };
      else if (i >= 0) items.splice(i, 1);
      else if (now && items.length < maxItems) items.push({ name: now, note: '' });
    });
  const background = pastTables(c.classId)
    .map((x) => (x === t ? (next.some(Boolean) ? `${t.label}: ${next.join(SEP)}` : undefined) : lineOf(c.background, x)))
    .filter((l): l is string => !!l);
  return { background, items };
}

/** p. 28: Strength + 8 normal-sized items without a problem, never more than twice that; containers add their room. */
export const capacity = (str: number, items: readonly Item[] = []) => Math.max(0, str + 8) + room(items);
export const maxCarry = (str: number, items: readonly Item[] = []) => 2 * Math.max(0, str + 8) + room(items);
/** p. 28 counts carried items, so the animals and the wagon of the starting tables (pp. 21-22) don't. */
// shortcut: matched by name, so a renamed or hand-added animal counts as carried; add a flag to Item if players need that.
// Companions from the classes' tables walk on their own too (pp. 47-53, Feretory p. 64).
const NOT_CARRIED =
  /^(Small wagon|Donkey|Small but vicious dog|Monkeys|Ancient gore-hound|Hawk|'Poltroon' the court jester|Barbarister the incredible horse|Hamfund the squire|Hegelian owl)\b/;
export const isCarried = (i: Item) => !NOT_CARRIED.test(i.name);
/** p. 23: a shield soaks 1 more from each hit. The Songbird's Spinal husk "Also doubles as a shield" (Heretic, Sacrilegious Songbird, printed p. 10). */
// shortcut: matched by name like NOT_CARRIED, so a renamed shield stops counting; add a flag to Item if players need that.
export const isShield = (i: Item) => /^(Shield|Spinal husk)\b/.test(i.name);
export const carried = (items: readonly Item[]) => items.filter((i) => isCarried(i) && !roomOf(i)).length;

/** A weapon's damage dice, from a note written like the starting weapons' (p. 23): "d6", "d8, 12 bolts", "2d4". */
export const weaponDice = (i: Item) => /^(\d*d\d+(?:[+-]\d+)?)(?![\d+-])(?!\s*HP)/.exec(i.note)?.[1] ?? null;
/** A weapon's attack DR, from a note like the class weapons' (pp. 47, 53): "attack and defence DR10", "d4 at DR10"; else DR12. */
// shortcut: the "defence DR10 while you wield it" half isn't applied; read it here too if players ask for it.
export const weaponDr = (i: Item) => Number(/(?:\battack\b[^;,]*?|\bat) DR(\d+)/.exec(i.note)?.[1] ?? DEFAULT_DR);
/** Bows and crossbows come with arrows and bolts (p. 23); slings throw stones. They attack with Presence (p. 30). */
export const isRanged = (i: Item) => /\b(arrows|bolts)\b/.test(i.note) || /\bsling\b/i.test(i.name);

export type RollKind = 'test' | 'melee' | 'ranged' | 'defence';
/** p. 30: melee tests Strength, ranged Presence, defence Agility, all against DR12. */
export const KIND_ABILITY: Record<Exclude<RollKind, 'test'>, Ability> = { melee: 'str', ranged: 'pre', defence: 'agi' };
export const DEFAULT_DR = 12;
/** p. 28 */
export const DRS = [
  { dr: 6, label: 'so simple people laugh at you for failing' },
  { dr: 8, label: 'routine but some chance of failure' },
  { dr: 10, label: 'pretty simple' },
  { dr: 12, label: 'normal' },
  { dr: 14, label: 'difficult' },
  { dr: 16, label: 'really hard' },
  { dr: 18, label: 'should not be possible' },
] as const;

/** What the sheet knows that changes a DR. */
export interface DrContext {
  classId: string;
  /** The armor's original tier: damage to it doesn't change its penalties (p. 31). */
  armor: number;
  items: readonly Item[];
  str: number;
}
/** The DR changes that apply to this roll, each with its reason. */
export function drChanges(kind: RollKind, ability: Ability, x: DrContext) {
  const out: { n: number; why: string }[] = [];
  if ((ability === 'str' || ability === 'agi') && carried(x.items) > capacity(x.str, x.items)) out.push({ n: 2, why: 'overburdened' }); // p. 28;
  const a = ARMOR[x.armor]!;
  const armorN = kind === 'defence' ? a.defence : ability === 'agi' ? a.agility : 0;
  if (armorN) out.push({ n: armorN, why: a.name.toLowerCase() }); // p. 23
  const cls = classById(x.classId);
  if (cls?.dr && cls.dr.abilities.includes(ability) && !(kind === 'defence' && cls.dr.defence === false))
    out.push({ n: cls.dr.n, why: cls.name });
  return out;
}

/** p. 28: d20 + ability, at or over the DR. p. 31: a natural 20 or 1 on an attack or defence is a crit or fumble. */
export function testResult(d20: number, ability: number, dr: number, kind: RollKind) {
  const total = d20 + ability;
  const notes: string[] = [];
  const attack = kind === 'melee' || kind === 'ranged';
  if (d20 === 20 && attack) notes.push('crit: double damage, and the target’s armor drops a tier');
  if (d20 === 20 && kind === 'defence') notes.push('crit: you get a free attack');
  if (d20 === 1 && attack) notes.push('fumble: the weapon breaks or is lost');
  if (d20 === 1 && kind === 'defence') notes.push('fumble: double damage, and your armor drops a tier');
  return { total, success: total >= dr, notes };
}

/** +2, ±0, −1, as the sheet prints a modifier. */
export const signed = (n: number) => (n > 0 ? `+${n}` : n === 0 ? '±0' : `−${-n}`);

export const KIND_NAMES: Record<RollKind, string> = { test: 'Test', melee: 'Melee attack', ranged: 'Ranged attack', defence: 'Defence' };

/** The DR a roll is made against, and why it isn't the base: "12 + 2 medium armor + 2 Fanged Deserter" ('' when it is). */
export function testDr(
  c: { abilities: Scores; classId: string; armor: number; items: readonly Item[] },
  kind: RollKind,
  ability: Ability,
  base = DEFAULT_DR,
) {
  const changes = drChanges(kind, ability, { classId: c.classId, armor: c.armor, items: c.items, str: c.abilities.str });
  return {
    dr: base + changes.reduce((n, x) => n + x.n, 0),
    why: changes.length ? `${base} ${changes.map((x) => `${x.n > 0 ? '+' : '−'} ${Math.abs(x.n)} ${x.why}`).join(' ')}` : '',
  };
}

/** A d20 test as the sheet rolls it: the ability, the DR with every change that applies, and what came of it. */
export function rollTest(
  c: { abilities: Scores; classId: string; armor: number; items: readonly Item[] },
  kind: RollKind,
  ability: Ability,
  base = DEFAULT_DR,
  what = '',
) {
  const { dr, why } = testDr(c, kind, ability, base);
  const d20 = d('d20');
  const r = testResult(d20, c.abilities[ability], dr, kind);
  return {
    label: `${KIND_NAMES[kind]}${what ? ` with ${what}` : ''} (${ability.toUpperCase()})`,
    detail: `d20 ${d20} ${signed(c.abilities[ability])} = ${r.total} vs DR${dr}${why ? ` (${why})` : ''}: ${[r.success ? 'success' : 'failure', ...r.notes].join(', ')}`,
    total: r.total,
    d20,
    success: r.success,
    crit: d20 === 20 && kind !== 'test',
    fumble: d20 === 1 && kind !== 'test',
  };
}

/** p. 23: armor soaks its die from each hit (−d2 light to −d6 heavy, at its current tier), and a shield 1 more. Never below 0. */
export function rollHurt(raw: number, tier: number, shield: boolean) {
  const die = ARMOR[tier]!.reduce;
  const armor = die ? d(die) : 0;
  const taken = Math.max(0, raw - armor - (shield ? 1 : 0));
  const parts = [`${raw}`, die && `− ${die} armor ${armor}`, shield && '− 1 shield'].filter(Boolean).join(' ');
  return { taken, detail: `${parts} = ${taken}` };
}

/** p. 31: rest heals, never above the maximum. Infected characters heal nothing from rest. */
export const REST = { breather: 'd4', sleep: 'd6' } as const;
export const healed = (hp: number, max: number, by: number) => Math.min(max, hp + by);

/** "1 round", "3 rounds". */
const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

/** p. 29: rolled at 0 HP. `hp` is what the character has afterwards (negative is dead), never above `hpMax`; null leaves it alone. */
export function rollBroken(hpMax: number): { text: string; hp: number | null } {
  const wake = () => Math.min(hpMax, d('d4'));
  switch (d('d4')) {
    case 1:
      return { text: `Unconscious for ${count(d('d4'), 'round')}, then wake.`, hp: wake() };
    case 2: {
      const what = d('d6') === 6 ? 'Lost eye' : 'Broken or severed limb';
      return { text: `${what}. You can't act for ${count(d('d4'), 'round')}.`, hp: wake() };
    }
    case 3:
      return {
        text: `Hemorrhage: death in ${count(d('d2'), 'hour')} unless treated. All tests are DR16 the first hour, DR18 the last.`,
        hp: null,
      };
    default:
      return { text: 'Dead.', hp: -1 };
  }
}

/** p. 33: one ability changes on a d6. From −3 to +1 it rises unless the d6 is 1; above that it rises on a d6 at or over it and falls under it. */
export const betterAbility = (a: number, d6: number) => {
  if (a <= 1) return d6 === 1 ? Math.min(a, Math.max(-3, a - 1)) : a + 1;
  return d6 >= a ? Math.min(MAX_ABILITY, a + 1) : a - 1;
};

/** p. 33: getting better, when the GM says so. HP: 6d10 at or over the maximum adds d6. Then every ability, then the debris, left behind at the carrying limit (p. 28). */
export function getBetter(c: { abilities: Scores; hpMax: number; items: readonly Item[] }, maxItems: number) {
  const lines: string[] = [];
  const hpRoll = d('6d10');
  const gain = hpRoll >= c.hpMax ? d('d6') : 0;
  lines.push(gain ? `6d10 ${hpRoll}: max HP +${gain}` : `6d10 ${hpRoll}: max HP stays`);
  const abilities = { ...c.abilities };
  for (const a of ABILITIES) {
    const d6 = d('d6');
    abilities[a] = betterAbility(c.abilities[a], d6);
    lines.push(`${a.toUpperCase()} d6 ${d6}: ${c.abilities[a]} → ${abilities[a]}`);
  }
  const found = d('d6');
  const silver = found === 4 ? d('3d10') : 0;
  const scrollFound = found === 5 ? scroll('unclean') : found === 6 ? scroll('sacred') : null;
  // Room to carry it (p. 28) and room for it on the sheet, which saves at most maxItems.
  const fits = carried(c.items) < maxCarry(abilities.str, c.items) && c.items.length < maxItems;
  const item = fits ? scrollFound : null;
  lines.push(
    silver ? `found ${silver} silver` : scrollFound ? `found ${scrollFound.name}${fits ? '' : ", but can't carry it"}` : 'found nothing',
  );
  return { hpMax: c.hpMax + gain, abilities, silver, scroll: scrollFound, item, lines };
}

/** What getting better changed, one sentence each, for the player to read. */
export function betterChanges(c: { abilities: Scores; hpMax: number }, r: ReturnType<typeof getBetter>) {
  return [
    r.hpMax > c.hpMax ? `Max HP ${c.hpMax} → ${r.hpMax}` : `Max HP stays ${c.hpMax}`,
    ...ABILITIES.map((a) =>
      r.abilities[a] === c.abilities[a]
        ? `${ABILITY_NAMES[a]} stays ${signed(c.abilities[a])}`
        : `${ABILITY_NAMES[a]} ${signed(c.abilities[a])} → ${signed(r.abilities[a])}`,
    ),
    r.silver
      ? `Found ${r.silver} silver in the debris.`
      : r.scroll
        ? `Found ${r.scroll.name} in the debris${r.item ? '' : ", but can't carry it"}.`
        : 'Found nothing in the debris.',
  ];
}
