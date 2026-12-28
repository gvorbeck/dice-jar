import { z } from 'zod';
import { ABILITIES, MAX_SCORE, START_POINTS, fits, slotCount, slotsUsed, type Ability } from '@/rules/core';

/** Lengths the rules in firestore.rules also enforce. */
export const MAX_LINE = 100;
export const MAX_PROSE = 4000;
export const MAX_ITEMS = 60;
export const MAX_XP = 9_999_999;
/** The largest total a roll can log. */
export const MAX_TOTAL = 9_999_999;

const score = z.number().int().min(0).max(MAX_SCORE);
const whole = (max: number) => z.number().int().min(0).max(max);
const item = z.object({ name: z.string().max(MAX_LINE), slots: whole(99), armor: z.boolean() });

export const schema = z.object({
  version: z.literal(1),
  created: z.boolean(),
  name: z.string().max(MAX_LINE),
  description: z.string().max(MAX_PROSE),
  abilities: z.object(Object.fromEntries(ABILITIES.map((a) => [a, score])) as Record<Ability, typeof score>),
  careers: z.array(z.string().max(MAX_LINE)).max(2),
  level: z.number().int().min(1).max(10),
  xp: whole(MAX_XP),
  hp: whole(999),
  hpMax: whole(999),
  wounds: whole(99),
  coins: whole(MAX_XP),
  items: z.array(item).max(MAX_ITEMS),
  notes: z.string().max(MAX_PROSE),
});

export type Character = z.infer<typeof schema>;
export type Item = Character['items'][number];

export const newCharacter = (): Character => ({
  version: 1,
  created: false,
  name: '',
  description: '',
  abilities: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
  careers: [],
  level: 1,
  xp: 0,
  hp: 0,
  hpMax: 0,
  wounds: 0,
  coins: 0,
  items: [],
  notes: '',
});

/** Stored data is never trusted: throws when it isn't a sheet this version understands. */
export const parseCharacter = (raw: unknown): Character => schema.parse(raw);

/** Set by 'Open sheet' once PC Creation (p. 4) is done. A flag, not a guess from the fields: the name and the gear change in play, and the creator's rolls must not reopen on a played sheet. */
export const isCreated = (c: Character) => c.created;

/** Nothing placed, rolled, picked or written yet: a character left like this is deleted, so the game keeps no card nobody made. */
export const isBlank = (c: Character) =>
  !c.created &&
  Object.values(c.abilities).every((a) => !a) &&
  !c.hpMax &&
  !c.careers.length &&
  !c.coins &&
  !c.items.length &&
  !c.name.trim() &&
  !c.description.trim() &&
  !c.notes.trim();

/** What still blocks the sheet, in the order the creation steps ask for it (p. 4). */
/** p. 4: creation takes only what can be carried. */
export const hasRoom = (c: Character, slots: number) => c.items.length < MAX_ITEMS && fits(c.items, c.coins, slots, c.abilities.con);

/** What is still open, each with the creation step it belongs to (PC Creation, p. 4): 0 abilities and hit points, 1 careers, 2 gear, 3 name. */
const open = (c: Character): [step: number, message: string][] => {
  const checks: [number, string | false][] = [
    [0, Object.values(c.abilities).reduce((a, b) => a + b, 0) < START_POINTS && `Place ${START_POINTS} ability points`],
    [1, c.careers.length < 2 && 'Choose two careers'],
    [0, c.hpMax < 1 && 'Roll hit points'],
    [2, slotsUsed(c.items, c.coins) > slotCount(c.abilities.con) && 'Carry no more than your item slots'], // p. 4: only what you can carry
    [1, c.careers.length > new Set(c.careers).size && 'Choose two different careers'],
    [3, !c.name.trim() && 'Name your character'],
  ];
  return checks.filter((x): x is [number, string] => !!x[1]);
};

export const missing = (c: Character) => open(c).map(([, message]) => message);

/** What one creation step still has open, as one line. */
export const missingAt = (step: number) => (c: Character) =>
  open(c)
    .filter(([s]) => s === step)
    .map(([, message]) => message)
    .join('. ') || false;

/** For each creation step, in order: does it still have something open? */
export const openSteps = (c: Character) => {
  const steps = new Set(open(c).map(([step]) => step));
  return [0, 1, 2, 3].map((step) => steps.has(step));
};

/** The fields the game page lists, copied beside the sheet so listing never parses one. */
export const summary = (c: Character) => ({
  name: c.name.trim(),
  careers: c.careers.join(', '),
  level: c.level,
  hp: c.hp,
  hpMax: c.hpMax,
});
