import type { Character } from '@/model/character';
import { loadoutItems, weaponsIn } from '@/rules';
import { SAVES, STATS, type Save, type Stat } from '@/rules/data/classes';

// The terminal's command line: text in, an action or an error line out. The sheet runs the action with the same rules its buttons use.

export type Weapon = ReturnType<typeof weaponsIn>[number];
export type Command =
  | { do: 'roll'; key: Stat | Save }
  | { do: 'panic' }
  | { do: 'stress' | 'hp' | 'min'; n: number; relative: boolean }
  | { do: 'wound'; n: 1 | -1 }
  | { do: 'damage'; weapon: Weapon }
  | { do: 'clear' }
  | { do: 'help' }
  | { error: string };

// In this order, so a shortened name picks the first match: H is HP, S is STRESS, M is MIN, ROLL S is STRENGTH.
const NAMES = ['roll', 'panic', 'stress', 'min', 'hp', 'help', 'wound', 'damage', 'dmg', 'clear'] as const;
const KEYS = [...STATS, ...SAVES];

const pick = <T extends string>(list: readonly T[], word: string) => (word ? list.find((x) => x.startsWith(word)) : undefined);
const number = (word: string | undefined) => {
  const m = /^[+-]?\d{1,4}$/.exec(word ?? '');
  return m ? { n: Number(m[0]), relative: /^[+-]/.test(m[0]) } : null;
};

/** null for an empty line. */
export const parseCommand = (text: string, c: Character): Command | null => {
  const [word, arg] = text.trim().toLowerCase().split(/\s+/);
  if (!word) return null;
  const name = pick(NAMES, word);
  switch (name) {
    case 'roll': {
      const key = pick(KEYS, arg ?? '');
      return key ? { do: 'roll', key } : { error: 'ROLL WHAT? TRY ROLL STRENGTH.' };
    }
    case 'panic':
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
    case 'wound':
      return arg === '+1' || arg === '-1' ? { do: 'wound', n: arg === '+1' ? 1 : -1 } : { error: 'WOUND NEEDS +1 OR -1.' };
    case 'damage':
    case 'dmg': {
      const kit = weaponsIn(loadoutItems(c));
      if (!kit.length) return { error: 'NO WEAPON IN YOUR KIT.' };
      const weapon =
        arg &&
        kit.find((w) =>
          w.name
            .toLowerCase()
            .split(' ')
            .some((part) => part.startsWith(arg)),
        );
      return weapon ? { do: 'damage', weapon } : { error: `DAMAGE WHICH? TRY DAMAGE ${kit[0]!.name.split(' ').at(-1)!.toUpperCase()}.` };
    }
    default:
      return { error: `UNKNOWN COMMAND: ${word.toUpperCase()}. TYPE HELP.` };
  }
};
