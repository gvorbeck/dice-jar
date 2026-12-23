/** The hit die of a character, after the race. */

import type { TwoHPClass, Character, RacialModificationInfo } from '../types/index.ts';
import { allClasses, allRaces } from '../data/index.ts';
import { LEVEL_UP_CONSTANTS } from '../constants/index.ts';
import { findById, hasCustomClasses } from './character.ts';

// Note: Using direct imports here to avoid circular dependency with barrel file

// ============================================================================
// HIT DICE CALCULATIONS
// ============================================================================

/** The sides of a hit die written as "1d8", or undefined for other text. */
export const dieSize = (hitDie: string): number | undefined => {
  const sides = /^\d*d(\d+)/.exec(hitDie)?.[1];
  return sides ? Number(sides) : undefined;
};

/** The hit points each level after 9th adds: 2 for some classes, else 1, custom classes included. */
export const fixedHPGain = (classId: string) => (LEVEL_UP_CONSTANTS.TWO_HP_CLASSES.includes(classId as TwoHPClass) ? 2 : 1);

export function calculateHitDie(character: Character): string | null {
  if (!character.class) return null;

  if (hasCustomClasses(character)) {
    return character.hp.die || '1d6';
  }

  const primaryClass = findById(character.class, allClasses);
  if (!primaryClass?.hitDie) return null;

  return applyRacialHitDiceModifications(character.race, primaryClass.hitDie);
}

function applyRacialHitDiceModifications(raceId: string, baseHitDie: string): string {
  const raceData = findById(raceId, allRaces);
  if (!raceData?.specialAbilities) return baseHitDie;

  let modifiedHitDie = baseHitDie;

  for (const ability of raceData.specialAbilities) {
    const hitDiceRestriction = ability.effects?.hitDiceRestriction;
    if (hitDiceRestriction?.maxSize) {
      modifiedHitDie = applyHitDiceRestriction(modifiedHitDie, hitDiceRestriction.maxSize);
    } else if (hitDiceRestriction?.sizeDecrease) {
      modifiedHitDie = applyHitDiceDecrease(modifiedHitDie);
    }

    const hitDiceBonus = ability.effects?.hitDiceBonus;
    if (hitDiceBonus?.sizeIncrease) {
      modifiedHitDie = applyHitDiceIncrease(modifiedHitDie);
    }
  }

  return modifiedHitDie;
}

function applyHitDiceRestriction(currentHitDie: string, maxSizeRestriction: string): string {
  const classMatch = currentHitDie.match(/\d*d(\d+)/);
  const restrictedMatch = maxSizeRestriction.match(/d(\d+)/);

  if (classMatch?.[1] && restrictedMatch?.[1]) {
    const classDieSize = parseInt(classMatch[1], 10);
    const restrictedDieSize = parseInt(restrictedMatch[1], 10);

    if (restrictedDieSize < classDieSize) {
      return `1${maxSizeRestriction}`;
    }
  }

  return currentHitDie;
}

function applyHitDiceDecrease(currentHitDie: string): string {
  const match = currentHitDie.match(/\d*d(\d+)/);
  if (!match?.[1]) return currentHitDie;

  const currentSize = parseInt(match[1], 10);
  let newSize: number;

  switch (currentSize) {
    case 12:
      newSize = 10;
      break;
    case 10:
      newSize = 8;
      break;
    case 8:
      newSize = 6;
      break;
    case 6:
      newSize = 4;
      break;
    case 4:
      newSize = 3;
      break;
    default:
      newSize = currentSize;
  }

  return `1d${newSize}`;
}

function applyHitDiceIncrease(currentHitDie: string): string {
  const match = currentHitDie.match(/\d*d(\d+)/);
  if (!match?.[1]) return currentHitDie;

  const currentSize = parseInt(match[1], 10);
  let newSize: number;

  switch (currentSize) {
    case 4:
      newSize = 6;
      break;
    case 6:
      newSize = 8;
      break;
    case 8:
      newSize = 10;
      break;
    case 10:
      newSize = 12;
      break;
    default:
      newSize = currentSize;
  }

  return `1d${newSize}`;
}

export function getRacialModificationInfo(character: Character): RacialModificationInfo | null {
  if (hasCustomClasses(character)) {
    return null;
  }

  const primaryClass = findById(character.class, allClasses);
  const raceData = findById(character.race, allRaces);

  if (!primaryClass?.hitDie || !raceData?.specialAbilities) return null;

  const originalHitDie = primaryClass.hitDie;
  const modifiedHitDie = calculateHitDie(character);

  if (originalHitDie === modifiedHitDie) return null;

  for (const ability of raceData.specialAbilities) {
    const hitDiceRestriction = ability.effects?.hitDiceRestriction;
    const hitDiceBonus = ability.effects?.hitDiceBonus;

    if (hitDiceRestriction?.maxSize) {
      const classMatch = originalHitDie.match(/\d*d(\d+)/);
      const restrictedMatch = hitDiceRestriction.maxSize.match(/d(\d+)/);

      if (classMatch?.[1] && restrictedMatch?.[1]) {
        const classDieSize = parseInt(classMatch[1], 10);
        const restrictedDieSize = parseInt(restrictedMatch[1], 10);

        if (restrictedDieSize < classDieSize) {
          return {
            abilityName: ability.name,
            originalHitDie,
            modifiedHitDie: modifiedHitDie || originalHitDie,
            modificationType: 'restriction',
          };
        }
      }
    } else if (hitDiceRestriction?.sizeDecrease) {
      return {
        abilityName: ability.name,
        originalHitDie,
        modifiedHitDie: modifiedHitDie || originalHitDie,
        modificationType: 'decrease',
      };
    } else if (hitDiceBonus?.sizeIncrease) {
      return {
        abilityName: ability.name,
        originalHitDie,
        modifiedHitDie: modifiedHitDie || originalHitDie,
        modificationType: 'increase',
      };
    }
  }

  return null;
}
