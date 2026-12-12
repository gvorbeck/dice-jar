import { z } from 'zod';
import { CLASSES, SAVES, STATS, type Stat } from '@/rules/data/classes';
import { classOf, classSkills, leftToPick, maxWounds } from '@/rules';

/** Lengths the rules in firestore.rules also enforce. */
export const MAX_LINE = 100;
export const MAX_PROSE = 4000;
const MAX_SKILLS = 20;
/** Items in the kit, Stimpaks apart. */
export const MAX_GEAR = 30;
export const MAX_INJURIES = 20;
/** The largest total a roll can log. */
export const MAX_TOTAL = 9_999_999;

const whole = (max: number) => z.number().int().min(0).max(max);
/** A table roll: -1 until rolled, then the row (0-99 on a d100, 0-9 on a d10). */
const row = (max: number) => z.number().int().min(-1).max(max);
const scores = <K extends string>(keys: readonly K[]) =>
  z.object(Object.fromEntries(keys.map((k) => [k, whole(99)])) as Record<K, ReturnType<typeof whole>>);

const schema = z.object({
  version: z.literal(1),
  /** Set by Finish character; the creator shows until then. */
  created: z.boolean(),
  name: z.string().max(MAX_LINE),
  pronouns: z.string().max(MAX_LINE),
  notes: z.string().max(MAX_PROSE),
  className: z.enum(['', ...CLASSES.map((c) => c.id)] as [string, ...string[]]),
  /** The dice rolls before the class adjusts them; 0 until rolled. The totals come from `stats` and `saves` in rules. */
  stats: scores(STATS),
  saves: scores(SAVES),
  /** The Stat an Android takes -10 on, or a Scientist +5 on. */
  pick: z.enum(['', ...STATS] as [string, ...string[]]),
  health: whole(999),
  healthMax: whole(999),
  wounds: whole(9),
  stress: whole(20),
  minStress: whole(20),
  /** Bonus skills the player picked; the class's own skills are not stored. */
  skills: z.array(z.string().max(MAX_LINE)).max(MAX_SKILLS),
  /** Which of the class's bonus-skill paths. */
  path: whole(1),
  /** Results rolled on the Wound table, one line each, until the crew heals them. */
  injuries: z.array(z.string().max(MAX_LINE)).max(MAX_INJURIES),
  loadout: row(9),
  /** The kit: the loadout's items when it is rolled, then what the crew adds and loses. Stimpaks are the count below. */
  gear: z.array(z.string().max(MAX_LINE)).max(MAX_GEAR),
  trinket: row(99),
  patch: row(99),
  /** -1 until rolled. */
  credits: z.number().int().min(-1).max(MAX_TOTAL),
  stimpaks: whole(99),
  /** Stimpak doses taken; the player clears them when 24 hours have passed. */
  doses: whole(99),
  highScore: whole(999),
  conditions: z.string().max(MAX_PROSE),
});

export type Character = z.infer<typeof schema> & { className: '' | (typeof CLASSES)[number]['id']; pick: '' | Stat };

export const newCharacter = (): Character => ({
  version: 1,
  created: false,
  name: '',
  pronouns: '',
  notes: '',
  className: '',
  stats: { strength: 0, speed: 0, intellect: 0, combat: 0 },
  saves: { sanity: 0, fear: 0, body: 0 },
  pick: '',
  health: 0,
  healthMax: 0,
  wounds: 0,
  stress: 2,
  minStress: 2,
  skills: [],
  path: 0,
  loadout: -1,
  gear: [],
  injuries: [],
  trinket: -1,
  patch: -1,
  credits: -1,
  stimpaks: 0,
  doses: 0,
  highScore: 0,
  conditions: '',
});

/** Stored data is never trusted: throws when it isn't a sheet this version understands. */
export const parseCharacter = (raw: unknown): Character => schema.parse(raw) as Character;

/** Set by Finish character. A flag, not a guess from the fields: every field stays editable after creation. */
export const isCreated = (c: Character) => c.created;

/** Nothing rolled, picked or written yet: a character left like this is deleted, so the crew keeps no card nobody made. */
export const isBlank = (c: Character) =>
  !c.created &&
  !c.stats.strength &&
  !c.saves.sanity &&
  !c.className &&
  !c.healthMax &&
  c.loadout < 0 &&
  c.trinket < 0 &&
  c.patch < 0 &&
  c.credits < 0 &&
  !c.name.trim() &&
  !c.pronouns.trim() &&
  !c.notes.trim();

/** What still blocks Finish character, in the order of creation (pp. 4-5). */
export const missing = (c: Character) => {
  const k = classOf(c);
  return [
    !c.stats.strength && 'Roll your Stats and Saves.',
    !k && 'Select a class.',
    k?.pick && !c.pick && `Select the Stat for ${k.pick > 0 ? '+5' : '-10'}.`,
    !c.healthMax && 'Roll your Health.',
    (!k || leftToPick(c).some((n) => n > 0)) && 'Choose your bonus Skills.',
    c.loadout < 0 && 'Roll your Loadout.',
    (c.trinket < 0 || c.patch < 0 || c.credits < 0) && 'Roll your Trinket, Patch and Credits.',
    !c.name.trim() && 'Enter a name.',
  ].filter((m): m is string => !!m);
};

/** The fields the crew page lists, copied beside the sheet so listing never parses one. */
export const summary = (c: Character) => ({
  name: c.name.trim(),
  className: c.className,
  health: c.health,
  healthMax: c.healthMax,
  stress: c.stress,
  wounds: c.wounds,
  woundsMax: maxWounds(c),
});

/** Every skill the character has: the class's own, then the picks. */
export const allSkills = (c: Character) => [...classSkills(c), ...c.skills];
