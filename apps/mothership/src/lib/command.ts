import type { RollMode } from '@dice-jar/dice';
import type { Character } from '@/model/character';
import { weaponsIn } from '@/rules';
import { type InjuryType } from '@/rules/data/injuries';
import { SAVES, STATS, type Save, type Stat } from '@/rules/data/classes';

// The terminal's command line: text in, an action or an error line out. The sheet runs the action with the same rules its buttons use.

export type Weapon = ReturnType<typeof weaponsIn>[number];
export type Command =
  | { do: 'roll'; key: Stat | Save; mode: RollMode }
  | { do: 'dice'; expr: string }
  | { do: 'panic' | 'rest'; mode: RollMode }
  | { do: 'stress' | 'hp' | 'min' | 'credits'; n: number; relative: boolean }
  | { do: 'wound'; n: 1 | -1 }
  | { do: 'damage'; weapon: Weapon; mode: RollMode }
  | { do: 'add' | 'drop' | 'heal'; what: string }
  | { do: 'injury'; type: InjuryType }
  | { do: 'clear' }
  | { do: 'help' }
  | { error: string };

// In this order, so a shortened name picks the first match: H is HP, S is STRESS, M is MIN, C is CLEAR, ROLL S is STRENGTH.
const NAMES = [
  'roll',
  'panic',
  'stress',
  'min',
  'hp',
  'help',
  'wound',
  'damage',
  'dmg',
  'drop',
  'add',
  'injury',
  'clear',
  'rest',
  'credits',
] as const;
const KEYS = [...STATS, ...SAVES];
// Looks like dice notation (digits, d, %, F, keep/drop, arithmetic), so ROLL LUCK stays an error about stats. The dice package judges the rest when it rolls.
const DICE = /^(?=.*(?:\dd|d\d|d%|df))[\ddf%!()+\-*/×÷klh\s]+$/i;
// The columns of the Wound table (p. 29), and the book's long names for two of them.
const TYPES = ['blunt', 'bleeding', 'gunshot', 'fire', 'explosives', 'gore', 'massive'] as const;
const TYPE_OF: Record<(typeof TYPES)[number], InjuryType> = {
  blunt: 'blunt',
  bleeding: 'bleeding',
  gunshot: 'gunshot',
  fire: 'fire',
  explosives: 'fire',
  gore: 'gore',
  massive: 'gore',
};

const pick = <T extends string>(list: readonly T[], word: string) => (word ? list.find((x) => x.startsWith(word)) : undefined);
const number = (word: string | undefined, digits = 4) => {
  const m = new RegExp(`^[+-]?\\d{1,${digits}}$`).exec(word ?? '');
  return m ? { n: Number(m[0]), relative: /^[+-]/.test(m[0]) } : null;
};

// A last word of + or [+] gives Advantage, - or [-] Disadvantage.
const modeOf = (word: string | undefined): RollMode =>
  word === '+' || word === '[+]' ? 'adv' : word === '-' || word === '[-]' ? 'dis' : 'normal';
// A last word of signs, brackets and digits that is not an edge, like +1 or ++, is a mistyped one: rolling without it would log a roll nobody can edit.
const edgeTypo = (word: string) => /^[[\]+\-\d]+$/.test(word) && modeOf(word) === 'normal';
const EDGE_TYPO = { error: 'END WITH + OR - FOR ADVANTAGE OR DISADVANTAGE.' };

/** ROLL <key> with an edge, or ROLL <dice>. `kind` is a word that may follow the key and means nothing, like the SAVE of ROLL FEAR SAVE. */
const rollOf = <K extends string>(rest: string[], keys: readonly K[], example: string, kind?: (key: K) => string) => {
  const key = pick(keys, rest[0]?.toLowerCase() ?? '');
  if (key) {
    // Any other word must be the edge, so nothing typed is dropped from a roll.
    const after = rest.slice(1).filter((w) => w.toLowerCase() !== kind?.(key));
    const last = after.at(-1);
    // A check adds no Skill bonus or penalty, so a typed number gets its own error and not the edge one.
    if (after.length === 1 && /^[+-]?\d+$/.test(last!))
      return { error: 'ROLL TAKES NO BONUS OR PENALTY. ROLL 1D100-1 AND COMPARE IT WITH THE TARGET PLUS THE BONUS.' };
    if (after.length === 1 && edgeTypo(last!)) return EDGE_TYPO;
    if (after.length > 1 || (last && modeOf(last) === 'normal')) return { error: 'ROLL TAKES A STAT OR SAVE, THEN + OR -.' };
    return { do: 'roll' as const, key, mode: modeOf(last) };
  }
  const mode = modeOf(rest.at(-1));
  // Keep the highest die for Advantage, the lowest for Disadvantage.
  if (mode !== 'normal' && DICE.test(rest.slice(0, -1).join(' ')))
    return {
      error: `ADVANTAGE IS FOR CHECKS, PANIC, REST AND DAMAGE. FOR DICE, KEEP THE ${mode === 'adv' ? 'HIGHEST DIE: ROLL 2D20KH1' : 'LOWEST DIE: ROLL 2D20KL1'} FOR A D20.`,
    };
  const expr = rest.join(' ');
  if (!DICE.test(expr)) return { error: `ROLL WHAT? TRY ROLL ${example} OR ROLL 1D20.` };
  return { do: 'dice' as const, expr };
};

/** null for an empty line. */
export const parseCommand = (text: string, c: Character): Command | null => {
  const [first = '', ...rest] = text.trim().split(/\s+/);
  const word = first.toLowerCase();
  const arg = rest[0]?.toLowerCase();
  if (!word) return null;
  const name = pick(NAMES, word);
  switch (name) {
    case 'roll':
      // ROLL FEAR SAVE and ROLL STRENGTH CHECK read as ROLL FEAR and ROLL STRENGTH.
      return rollOf(rest, KEYS, 'STRENGTH', (key) => ((STATS as readonly string[]).includes(key) ? 'check' : 'save'));
    case 'panic':
    case 'rest': {
      const mode = modeOf(arg);
      // A typo like PANIC +1 would otherwise roll with no edge, into a log nobody can edit.
      if (rest.length > 1 || (arg && mode === 'normal')) return { error: `${name.toUpperCase()} TAKES ONLY + OR -.` };
      return { do: name, mode };
    }
    case 'clear':
    case 'help':
      return { do: name };
    case 'stress':
    case 'min':
    case 'hp': {
      const n = number(arg);
      if (n) return { do: name, ...n };
      return { error: `${name.toUpperCase()} NEEDS A NUMBER. TRY ${name.toUpperCase()} ${name === 'hp' ? '-3' : '+1'}.` };
    }
    case 'credits': {
      // Credits run to millions (MAX_CREDITS), so they take more digits than Stress or Health.
      const n = number(arg, 7);
      if (n) return { do: name, ...n };
      return { error: 'CREDITS NEEDS A NUMBER. TRY CREDITS -100.' };
    }
    case 'add':
    case 'drop': {
      const what = rest.join(' ');
      if (what) return { do: name, what };
      return { error: name === 'add' ? 'ADD WHAT? TRY ADD ROPE.' : 'DROP WHAT? TRY DROP GOGGLES.' };
    }
    case 'injury': {
      if (arg === 'heal') {
        const what = rest.slice(1).join(' ');
        return what ? { do: 'heal', what } : { error: 'HEAL WHICH INJURY? TRY INJURY HEAL RIB.' };
      }
      const type = pick(TYPES, arg ?? '');
      return type
        ? { do: 'injury', type: TYPE_OF[type] }
        : { error: 'INJURY WHAT? BLUNT, BLEEDING, GUNSHOT, FIRE OR GORE. HEAL <INJURY> REMOVES ONE.' };
    }
    case 'wound':
      return arg === '+1' || arg === '-1' ? { do: 'wound', n: arg === '+1' ? 1 : -1 } : { error: 'WOUND NEEDS +1 OR -1.' };
    case 'damage':
    case 'dmg': {
      const kit = weaponsIn(c.gear);
      if (!kit.length) return { error: 'NO WEAPON IN YOUR KIT.' };
      if (rest.length > 1 && edgeTypo(rest.at(-1)!)) return EDGE_TYPO;
      const mode = rest.length > 1 ? modeOf(rest.at(-1)) : 'normal';
      // Every word but the edge names the weapon, so nothing typed is dropped from a roll.
      const words = (mode !== 'normal' ? rest.slice(0, -1) : rest).map((w) => w.toLowerCase());
      const weapon =
        words.length > 0 &&
        kit.find((w) => {
          const parts = w.name.toLowerCase().split(' ');
          return words.every((x) => parts.some((part) => part.startsWith(x)));
        });
      if (!weapon) return { error: `DAMAGE WHICH? TRY DAMAGE ${kit[0]!.name.split(' ').at(-1)!.toUpperCase()}.` };
      return { do: 'damage', weapon, mode };
    }
    default:
      return { error: `UNKNOWN COMMAND: ${word.toUpperCase()}. TYPE HELP.` };
  }
};

export type ShipStat = 'thrusters' | 'battle' | 'systems';
export type ShipCommand =
  | { do: 'roll'; key: ShipStat; mode: RollMode }
  | { do: 'dice'; expr: string }
  | { do: 'hit'; n: number }
  | { do: 'mdmg' | 'hull' | 'fuel' | 'crew' | 'o2'; n: number; relative: boolean }
  | { do: 'add' | 'drop'; what: string }
  | { do: 'clear' }
  | { do: 'help' }
  | { error: string };

// In this order, so a shortened name picks the first match: H is HIT, C is CREW, ROLL S is SYSTEMS.
const SHIP_NAMES = ['roll', 'hit', 'hull', 'help', 'mdmg', 'fuel', 'crew', 'o2', 'add', 'drop', 'clear'] as const;
const SHIP_STATS: readonly ShipStat[] = ['thrusters', 'battle', 'systems'];
const EXAMPLE = { mdmg: '+1', hull: '-1', fuel: '-1', crew: '+1', o2: '-10' } as const;

/** The ship terminal's command line (Shipbreaker's Toolkit). null for an empty line. */
export const parseShipCommand = (text: string): ShipCommand | null => {
  const [first = '', ...rest] = text.trim().split(/\s+/);
  const word = first.toLowerCase();
  const arg = rest[0]?.toLowerCase();
  if (!word) return null;
  const name = pick(SHIP_NAMES, word);
  switch (name) {
    case 'roll':
      return rollOf(rest, SHIP_STATS, 'SYSTEMS');
    case 'hit': {
      const n = number(arg, 2);
      return n && !n.relative && n.n > 0 ? { do: 'hit', n: n.n } : { error: 'HIT NEEDS THE MDMG TAKEN. TRY HIT 3.' };
    }
    case 'mdmg':
    case 'hull':
    case 'fuel':
    case 'crew':
    case 'o2': {
      const n = number(arg, 5);
      if (n) return { do: name, ...n };
      return { error: `${name.toUpperCase()} NEEDS A NUMBER. TRY ${name.toUpperCase()} ${EXAMPLE[name]}.` };
    }
    case 'add':
    case 'drop': {
      const what = rest.join(' ');
      if (what) return { do: name, what };
      return { error: name === 'add' ? 'ADD WHAT? TRY ADD 40 CRATES OF ORE.' : 'DROP WHAT? TRY DROP ORE.' };
    }
    case 'clear':
    case 'help':
      return { do: name };
    default:
      return { error: `UNKNOWN COMMAND: ${word.toUpperCase()}. TYPE HELP.` };
  }
};
