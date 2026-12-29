import { z } from 'zod';
import type { BookShip } from '@/rules/data/ships';
import { MAX_LINE, MAX_PROSE } from './character';

/** A count the rules in firestore.rules also enforce. */
export const MAX_LIST = 30;

const whole = (max: number) => z.number().int().min(0).max(max);
const lines = z.array(z.string().max(MAX_LINE)).max(MAX_LIST);

// The Ship Manifest (Shipbreaker's Toolkit pp. 4-5, 42). Ranges leave room past the largest book ship, the Troopship (p. 25).
export const schema = z.object({
  version: z.literal(1),
  /** The Ship Identifier, its callsign. The title of the page has it. */
  name: z.string().max(MAX_LINE),
  captain: z.string().max(MAX_LINE),
  make: z.string().max(MAX_LINE),
  model: z.string().max(MAX_LINE),
  type: z.string().max(MAX_LINE),
  /** Written with the class as J1C-II (p. 6). A System Overhaul raises the class (p. 28), so both go past the book's 0-V. */
  jump: whole(9),
  shipClass: whole(9),
  transponder: z.boolean(),
  thrusters: whole(99),
  /** Battle before weapons and fighters, which add their bonuses to it (p. 29). */
  battleBase: whole(99),
  systems: whole(99),
  fuel: whole(999),
  fuelMax: whole(999),
  warpCores: whole(99),
  crew: whole(9999),
  crewMax: whole(9999),
  cryopods: whole(9999),
  escapePods: whole(999),
  /** -1 while life support works; then 1d10 x crew capacity (Player's Survival Guide p. 33). */
  oxygen: z.number().int().min(-1).max(99_999),
  /** At 9 the ship is destroyed (p. 35). */
  megadamage: whole(9),
  hull: whole(9),
  hullMax: whole(9),
  /** What a hit deals once a weapon is installed; Increased MDMG Output steps it up to 1d10 (p. 28). */
  mdmgBase: z.enum(['1', '1d5', '1d10']),
  hardpointsMax: whole(99),
  /** Names as the book lists them, so a book weapon or upgrade gets its effect; a repeat is a second one installed. */
  weapons: lines,
  upgradesMax: whole(99),
  upgrades: lines,
  /** Fighters in the hangar each add +1 Battle (p. 29); other small craft go in `craft`. */
  fighters: whole(99),
  craft: lines,
  cargo: lines,
  repairsMinor: lines,
  repairsMajor: lines,
  notes: z.string().max(MAX_PROSE),
});

export type Ship = z.infer<typeof schema>;

export const newShip = (): Ship => ({
  version: 1,
  name: '',
  captain: '',
  make: '',
  model: '',
  type: '',
  jump: 0,
  shipClass: 0,
  transponder: true,
  thrusters: 0,
  battleBase: 0,
  systems: 0,
  fuel: 0,
  fuelMax: 0,
  warpCores: 0,
  crew: 0,
  crewMax: 0,
  cryopods: 0,
  escapePods: 0,
  oxygen: -1,
  megadamage: 0,
  hull: 0,
  hullMax: 0,
  mdmgBase: '1',
  hardpointsMax: 0,
  weapons: [],
  upgradesMax: 0,
  upgrades: [],
  fighters: 0,
  craft: [],
  cargo: [],
  repairsMinor: [],
  repairsMajor: [],
  notes: '',
});

/** A manifest from a book stat block (Shipbreaker's Toolkit pp. 10-26), its fuel full. */
export const fromBook = (b: BookShip): Ship => ({
  ...newShip(),
  make: b.make,
  model: b.model,
  type: b.type,
  jump: b.jump,
  shipClass: b.shipClass,
  thrusters: b.thrusters,
  battleBase: b.battleBase,
  systems: b.systems,
  hull: b.hull,
  hullMax: b.hull,
  fuel: b.fuelMax,
  fuelMax: b.fuelMax,
  crewMax: b.crewMax,
  cryopods: b.cryopods,
  escapePods: b.escapePods,
  hardpointsMax: b.hardpointsMax,
  weapons: [...b.weapons],
  mdmgBase: b.mdmgBase,
  upgradesMax: b.upgradesMax,
  upgrades: [...b.upgrades],
  fighters: b.fighters,
  craft: [...b.craft],
});

/** Stored data is never trusted: throws when it isn't a manifest this version understands. */
export const parseShip = (raw: unknown): Ship => schema.parse(raw);

/** The fields the crew page lists, copied beside the manifest so listing never parses one. */
export const summary = (s: Ship) => ({
  name: s.name.trim(),
  type: s.type,
  jump: s.jump,
  shipClass: s.shipClass,
  megadamage: s.megadamage,
});
