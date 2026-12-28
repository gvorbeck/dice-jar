import { z } from 'zod';
import { ABILITIES, MAX_ABILITY, MIN_ABILITY, carried, maxCarry, type Ability } from '@/rules';
import { CLASSES, classById } from '@/rules/data/classes';

/** Lengths and caps the rules in firestore.rules also enforce. */
export const MAX_LINE = 100;
export const MAX_PROSE = 4000;
export const MAX_ITEMS = 60;
export const MAX_SILVER = 9_999_999;
/** The largest total a roll can log. */
export const MAX_TOTAL = 9_999_999;

const whole = (max: number) => z.number().int().min(0).max(max);
const ability = z.number().int().min(MIN_ABILITY).max(MAX_ABILITY);
const item = z.object({ name: z.string().max(MAX_LINE), note: z.string().max(MAX_LINE) });

export const schema = z.object({
  version: z.literal(1),
  created: z.boolean(),
  name: z.string().max(MAX_LINE),
  /** '' plays without a class (p. 21). */
  classId: z.enum(['', ...CLASSES.map((c) => c.id)]),
  abilities: z.object(Object.fromEntries(ABILITIES.map((a) => [a, ability])) as Record<Ability, typeof ability>),
  /** p. 29: 0 is broken, below 0 is dead. */
  hp: z.number().int().min(-99).max(999),
  hpMax: whole(999),
  omens: whole(99),
  powers: whole(99),
  silver: whole(MAX_SILVER),
  /** Days of food (p. 21). Resting without food heals nothing (p. 31). */
  food: whole(99),
  /** The armor's tier as found (p. 23), and what is left of it after crits and fumbles (p. 31). */
  armor: whole(3),
  armorTier: whole(3),
  infected: z.boolean(),
  features: z.array(z.string().max(MAX_LINE)).max(8),
  // shortcut: unused, kept because firestore.rules requires it; delete from both after the next release.
  background: z.array(z.string().max(200)).max(8),
  items: z.array(item).max(MAX_ITEMS),
  notes: z.string().max(MAX_PROSE),
});

export type Character = z.infer<typeof schema>;

export const newCharacter = (classId: Character['classId'] = ''): Character => ({
  version: 1,
  created: false,
  name: '',
  classId,
  abilities: { str: 0, agi: 0, pre: 0, tou: 0 },
  hp: 0,
  hpMax: 0,
  omens: 0,
  powers: 0,
  silver: 0,
  food: 0,
  armor: 0,
  armorTier: 0,
  infected: false,
  features: [],
  background: [],
  items: [],
  notes: '',
});

/** Stored data is never trusted: throws when it isn't a sheet this version understands. */
export const parseCharacter = (raw: unknown): Character => schema.parse(raw);

/** Set by 'Begin' once creation is done, so the creator's rolls never reopen on a played sheet. */
export const isCreated = (c: Character) => c.created;

/** Nothing rolled, named or written yet (a class may be picked): leaving it loses nothing. */
export const isBlank = (c: Character) =>
  !c.created && !c.hpMax && !c.silver && !c.name.trim() && !c.items.length && !c.background.some((b) => b.trim()) && !c.notes.trim();

/** What still blocks the sheet. A name is optional: "Name your character if you wish. It will not save you." (p. 21) */
export const missing = (c: Character) =>
  [
    c.hpMax < 1 && 'Roll abilities and hit points',
    c.silver < 1 && 'Roll your equipment',
    carried(c.items) > maxCarry(c.abilities.str, c.items) && 'Carry no more than twice Strength + 8 items, plus your containers', // p. 28
  ].filter((m): m is string => !!m);

export const className = (c: Pick<Character, 'classId'>) => classById(c.classId)?.name ?? '';

/** The fields the game page lists, copied beside the sheet so listing never parses one. */
export const summary = (c: Character) => ({ name: c.name.trim(), className: className(c), hp: c.hp, hpMax: c.hpMax });
