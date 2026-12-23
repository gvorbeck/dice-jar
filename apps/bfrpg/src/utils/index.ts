/**
 * Utils barrel file - exports all utility functions from consolidated files
 * Import everything from here: import { functionName } from "./index.ts"
 */

// Character utilities
export * from './character.ts';
export * from './characterLoad.ts';
export * from './abilityScores.ts';
export * from './hitDice.ts';
export * from './creationChoices.ts';

// Equipment utilities (type checking, packs, calculations)
export * from './equipment.ts';

// Game mechanics (dice, combat, constants)
export * from './mechanics.ts';

// Magic (spells, cantrips, encounters)
export * from './magic.ts';

// UI utilities (formatting, styling, positioning, validation)
export * from './ui.ts';

// Currency utilities (BFRPG currency conversion, weights, normalization)
export * from './currency.ts';

// Data utilities (logging, errors, GMBinder)
export * from './data.ts';

// Game content (monsters, treasure generation)
export * from './content.ts';

// Re-export validation utilities from validation module
export { Rules, ABILITY_NAMES, abilityScoreSchema, characterNameSchema } from '../validation/index.ts';
