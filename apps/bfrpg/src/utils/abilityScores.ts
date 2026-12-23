/** Ability scores and their modifiers. */

import { GAME_MECHANICS } from './mechanics.ts';

// Note: Using direct imports here to avoid circular dependency with barrel file

// Ability score ranges and their modifiers
const ABILITY_SCORE_RANGES = {
  VERY_LOW: { min: 1, max: 3, modifier: -3 },
  LOW: { min: 4, max: 5, modifier: -2 },
  BELOW_AVERAGE: { min: 6, max: 8, modifier: -1 },
  AVERAGE: { min: 9, max: 12, modifier: 0 },
  ABOVE_AVERAGE: { min: 13, max: 15, modifier: 1 },
  HIGH: { min: 16, max: 17, modifier: 2 },
  VERY_HIGH: { min: 18, max: Infinity, modifier: 3 },
} as const;

// Optimized O(1) ability modifier lookup table
const MODIFIER_LOOKUP: Record<number, number> = (() => {
  const lookup: Record<number, number> = {};

  Object.values(ABILITY_SCORE_RANGES).forEach(({ min, max, modifier }) => {
    const actualMax = max === Infinity ? 25 : max; // Reasonable upper bound
    for (let i = min; i <= actualMax; i++) {
      lookup[i] = modifier;
    }
  });

  return lookup;
})();

export const calculateModifier = (score: number): number => {
  return MODIFIER_LOOKUP[score] ?? GAME_MECHANICS.DEFAULT_HIGH_MODIFIER;
};

export const formatModifier = (modifier: number): string => {
  return modifier >= 0 ? `+${modifier}` : `${modifier}`;
};

export const getAbilityScoreCategory = (score: number, allScores: number[]): 'highest' | 'lowest' | 'normal' => {
  const highestScore = Math.max(...allScores);
  const lowestScore = Math.min(...allScores);

  if (score === highestScore) return 'highest';
  if (score === lowestScore) return 'lowest';
  return 'normal';
};
