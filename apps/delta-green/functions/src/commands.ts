import { SAN_KINDS, SAN_KIND_LABEL } from '../../src/model/live';
import { sessionCommands, shortCommands } from '../../../../packages/discord-bot/bot';

// The /dg command as registered with Discord (npm run discord:register). Option types: 1 subcommand, 3 string, 4 integer.
const ROLL = {
  type: 1,
  name: 'roll',
  description: 'Roll a test for your Agent, or any dice',
  options: [
    { type: 3, name: 'test', description: 'Stat, Luck, SAN, skill, or dice like 2D6+1', required: true, autocomplete: true },
    { type: 4, name: 'modifier', description: '-20 for a penalty, 20 for a bonus (tests only)', min_value: -100, max_value: 100 },
  ],
};
const DAMAGE = {
  type: 1,
  name: 'damage',
  description: 'Your Agent gets hurt: roll or enter the damage and it comes off your HP',
  options: [{ type: 3, name: 'dice', description: '1D10, 2D6+1, or a number like 7 (damage taken)', required: true, max_length: 20 }],
};

/** Short forms: `/dg r t: m:` is `/dg roll test: modifier:`, `/dg d d:` is `/dg damage dice:`. */
const SHORT = [
  { of: ROLL, name: 'r', options: { test: 't', modifier: 'm' } as Record<string, string> },
  { of: DAMAGE, name: 'd', options: { dice: 'd' } as Record<string, string> },
];
const { commands: SHORTS, aliases } = shortCommands(SHORT, 'dg');
/** Short command name → the full command and its option names. */
export const ALIASES = aliases;

export const DG = {
  name: 'dg',
  description: 'Play your yourcodena.me Agent',
  contexts: [0], // server channels only
  options: [
    ROLL,
    SHORTS[0]!,
    DAMAGE,
    SHORTS[1]!,
    {
      type: 1,
      name: 'san',
      description: "Your Agent loses SAN: SAN test and loss, with the sheet's rules",
      options: [
        {
          type: 3,
          name: 'loss',
          description: 'Success/failure like 0/1D6 (makes the SAN test), or 1D6 to just lose it',
          required: true,
          max_length: 20,
        },
        {
          type: 3,
          name: 'kind',
          description: 'What caused it (adaptation tracks violence and helplessness)',
          required: true,
          choices: SAN_KINDS.map((k) => ({ name: SAN_KIND_LABEL[k], value: k })),
        },
      ],
    },
    { type: 1, name: 'sheet', description: "Your Agent's HP, WP, SAN and BP (only you see it)" },
    ...sessionCommands({ one: 'Agent', a: 'an Agent' }, 'yourcodena.me/g/'),
  ],
};
