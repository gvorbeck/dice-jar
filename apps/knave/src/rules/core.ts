// The rules that need no dice and no other package, so the Discord bot's Functions can import them.
// Every rule here cites the Knave 2e page it comes from.

export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export type Ability = (typeof ABILITIES)[number];
export type Scores = Record<Ability, number>;
/** p. 4 */
export const ABILITY_NAMES: Record<Ability, string> = {
  str: 'strength',
  dex: 'dexterity',
  con: 'constitution',
  int: 'intelligence',
  wis: 'wisdom',
  cha: 'charisma',
};
export const MAX_SCORE = 10; // p. 4: scores run 0 to 10
export const START_POINTS = 3; // p. 4

/** p. 4, 6: 10 + CON item slots (and as many wounds before death). */
export const slotCount = (con: number) => 10 + con;
export const COINS_PER_SLOT = 500; // p. 6
/** p. 6: slots taken by gear and by coins (500 coins fill a slot). */
// shortcut: reads "500 coins use a full slot" as whole slots only, so 499 coins take none; round up if the owner prefers.
export const slotsUsed = (items: readonly { slots: number }[], coins: number) =>
  items.reduce((n, i) => n + i.slots, 0) + Math.floor(coins / COINS_PER_SLOT);
/** p. 4: you only take what you can carry, so an item needs its slots free. */
export const fits = (items: readonly { slots: number }[], coins: number, slots: number, con: number) =>
  slotsUsed(items, coins) + slots <= slotCount(con);
/** p. 6: wounds fill slots from the highest down, so gear that reaches into them must be dropped. */
export const droppedSlots = (used: number, max: number, wounds: number) => Math.max(0, used - (max - wounds));

/** p. 38: up to 7 armor pieces, each 1 AP. p. 4: AC is AP + 11. */
const MAX_ARMOR = 7;
export const armorClass = (items: readonly { armor: boolean }[]) => 11 + Math.min(MAX_ARMOR, items.filter((i) => i.armor).length);

/** pp. 6-7, 20: a d20 plus an ability against 11 + difficulty (5 unless the GM says otherwise), or against Armor Class for an attack. */
export const DEFAULT_DIFFICULTY = 5;
export const checkTarget = (difficulty: number) => 11 + difficulty;
export const checkResult = (d20: number, bonus: number, target: number, attack: boolean) => {
  const total = d20 + bonus;
  const notes = [];
  if (attack && total >= 21) notes.push('free maneuver'); // p. 20
  if (attack && d20 === 1) notes.push('weapon breaks'); // p. 20
  return { total, hit: total >= target, notes };
};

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
const SIGNED = (n: number) => (n < 0 ? `− ${-n}` : `+ ${n}`);

/** One check or attack as the roll log shows it (pp. 6-7, 20): a d20, the ability, and advantage (+5) or disadvantage (-5). */
export function check(c: { d20: number; ability: Ability | 'none'; score: number; edge: number; target: number; attack: boolean }) {
  const r = checkResult(c.d20, c.score + c.edge, c.target, c.attack);
  const tag = c.ability === 'none' ? '' : ` (${c.ability.toUpperCase()})`;
  const parts = [
    `d20 ${c.d20}`,
    c.ability !== 'none' && `${SIGNED(c.score)} ${c.ability.toUpperCase()}`,
    c.edge !== 0 && `${SIGNED(c.edge)} ${c.edge > 0 ? 'advantage' : 'disadvantage'}`,
    `= ${r.total} against ${c.target}`,
  ].filter(Boolean);
  return {
    label: `${c.attack ? 'Attack' : 'Check'}${tag}`,
    detail: `${parts.join(' ')}: ${[r.hit ? 'success' : 'failure', ...r.notes].join(', ')}`,
    total: r.total,
  };
}

/** p. 6: PCs die when all of their slots are filled with wounds. */
export const isDead = (c: { wounds: number; abilities: { con: number } }) => c.wounds >= slotCount(c.abilities.con);

/** p. 6: damage comes off HP, and each point past 0 fills a slot with a wound. Direct damage goes to the slots at once. */
export const takeDamage = (c: { hp: number; wounds: number; abilities: { con: number } }, damage: number, direct = false) => {
  const off = direct ? 0 : Math.min(c.hp, damage);
  return { hp: c.hp - off, wounds: Math.min(slotCount(c.abilities.con), c.wounds + damage - off) };
};

/** p. 6: a night's sleep and a meal return HP to its maximum, and in a safe haven heal one wound too. */
export const rested = (c: { hp: number; hpMax: number; wounds: number }, safeHaven: boolean) => ({
  hp: c.hpMax,
  wounds: Math.max(0, c.wounds - (safeHaven ? 1 : 0)),
});
