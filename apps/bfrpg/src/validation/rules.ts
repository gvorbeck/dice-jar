/**
 * Reusable validation rules
 * Consolidates common validation patterns from across the codebase
 */

import type { ValidationRule, ValidationSchema } from '../types/validation.ts';
import { createRule } from './core.ts';
import type { Race, Class } from '../types/index.ts';
import { isCustomClass, isCustomRace } from '../utils/character.ts';

// Ability score constants
const ABILITY_SCORE_RANGE = {
  MIN: 3,
  MAX: 18,
} as const;

export const ABILITY_NAMES = ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'] as const;

export type AbilityName = (typeof ABILITY_NAMES)[number];

/**
 * Common validation rules
 */
export const Rules = {
  // Basic type validation
  isString: createRule<unknown>('isString', (value) => typeof value === 'string', 'Must be a string'),

  isNumber: createRule<unknown>('isNumber', (value) => typeof value === 'number', 'Must be a number'),

  isInteger: createRule<number>('isInteger', (value) => Number.isInteger(value), 'Must be an integer'),

  // String validation
  minLength: (min: number): ValidationRule<string> =>
    createRule('minLength', (value) => value.length >= min, `Must be at least ${min} characters`),

  maxLength: (max: number): ValidationRule<string> =>
    createRule('maxLength', (value) => value.length <= max, `Must be no more than ${max} characters`),

  pattern: (regex: RegExp, message: string): ValidationRule<string> => createRule('pattern', (value) => regex.test(value), message),

  // Number validation
  min: (min: number): ValidationRule<number> => createRule('min', (value) => value >= min, `Must be at least ${min}`),

  max: (max: number): ValidationRule<number> => createRule('max', (value) => value <= max, `Must be no more than ${max}`),

  range: (min: number, max: number): ValidationRule<number> =>
    createRule('range', (value) => value >= min && value <= max, `Must be between ${min} and ${max}`),

  // Ability score validation
  isValidAbilityScore: createRule<unknown>(
    'isValidAbilityScore',
    (value) => typeof value === 'number' && value >= ABILITY_SCORE_RANGE.MIN && value <= ABILITY_SCORE_RANGE.MAX && Number.isInteger(value),
    `Must be an integer between ${ABILITY_SCORE_RANGE.MIN} and ${ABILITY_SCORE_RANGE.MAX}`,
  ),

  // Character name validation
  characterName: createRule<string>(
    'characterName',
    (value) => {
      const trimmed = value.trim();
      // Counted as a player sees them: an accent or an invisible filler is not a letter of its own.
      const length = [...trimmed.normalize().replace(/[\p{M}\p{Default_Ignorable_Code_Point}]/gu, '')].length;
      return (
        length >= 2 &&
        length <= 50 &&
        trimmed.length <= 200 &&
        /(?!\p{Default_Ignorable_Code_Point})\p{L}/u.test(trimmed) &&
        /^(?:[\p{L}\p{M}\s\-'’.]|\u200C|\u200D)+$/u.test(trimmed)
      );
    },
    'Name must be 2-50 characters, with at least one letter, and only letters, spaces, hyphens, apostrophes and periods',
  ),

  // Array validation
  nonEmptyArray: createRule<unknown[]>(
    'nonEmptyArray',
    (value) => Array.isArray(value) && value.length > 0,
    'Must select at least one item',
  ),

  // Race validation
  validRace: (availableRaces: Race[]): ValidationRule<string> =>
    createRule(
      'validRace',
      (value) => value === '' || value === 'custom' || availableRaces.some((r) => r.id === value) || isCustomRace(value),
      'Selected race is not available',
    ),

  // Class validation
  validClassArray: (availableClasses: Class[]): ValidationRule<string[]> =>
    createRule(
      'validClassArray',
      (classes) =>
        Array.isArray(classes) &&
        classes.every(
          (classId) => typeof classId === 'string' && (isCustomClass(classId) || availableClasses.some((c) => c.id === classId)),
        ),
      'One or more selected classes are not available',
    ),
};

// ============================================================================
// VALIDATION SCHEMAS
// ============================================================================

export const abilityScoreSchema: ValidationSchema<number> = {
  required: true,
  rules: [Rules.isValidAbilityScore, Rules.isInteger],
};

export const characterNameSchema: ValidationSchema<string> = {
  required: true,
  rules: [Rules.characterName],
};
