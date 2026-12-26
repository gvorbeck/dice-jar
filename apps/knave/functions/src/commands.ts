import { sessionCommands, shortCommands } from '../../../../packages/discord-bot/bot';

// The /gq command as registered with Discord (npm run discord:register). Option types: 1 subcommand, 3 string, 4 integer, 5 yes/no.
const ROLL = {
  type: 1,
  name: 'roll',
  description: 'A check or attack for your character, or any dice',
  options: [
    { type: 3, name: 'test', description: 'Ability, or dice like 2d6+1', required: true, autocomplete: true },
    { type: 4, name: 'difficulty', description: 'Check difficulty, 0-10 (5 if left empty)', min_value: 0, max_value: 10 },
    { type: 4, name: 'ac', description: 'Target Armor Class: makes it an attack', min_value: 1, max_value: 30 },
    {
      type: 4,
      name: 'advantage',
      description: '+5 or -5',
      choices: [
        { name: 'Advantage +5', value: 5 },
        { name: 'Disadvantage -5', value: -5 },
      ],
    },
  ],
};
const DAMAGE = {
  type: 1,
  name: 'damage',
  description: 'Your character gets hurt: it comes off HP, then fills wounds',
  options: [
    { type: 3, name: 'dice', description: 'd6, 2d6+1, or a number like 7 (damage taken)', required: true, max_length: 20 },
    { type: 5, name: 'direct', description: 'Direct damage goes to wounds, past HP' },
  ],
};

const { commands: SHORTS, aliases } = shortCommands(
  [
    { of: ROLL, name: 'r', options: { test: 't', difficulty: 'd', advantage: 'a' } },
    { of: DAMAGE, name: 'd', options: { dice: 'd' } },
  ],
  'gq',
);
/** Short command name → the full command and its option names. */
export const ALIASES = aliases;

export const GQ = {
  name: 'gq',
  description: 'Play your Glyph Quest character',
  contexts: [0], // server channels only
  options: [
    ROLL,
    SHORTS[0]!,
    DAMAGE,
    SHORTS[1]!,
    {
      type: 1,
      name: 'rest',
      description: "A night's sleep and a meal: HP back to its maximum",
      options: [{ type: 5, name: 'safe', description: 'In a safe haven: one wound heals too' }],
    },
    { type: 1, name: 'sheet', description: "Your character's HP, wounds and abilities (only you see it)" },
    ...sessionCommands({ one: 'character', a: 'a character' }, 'glyph.quest/g/'),
  ],
};
