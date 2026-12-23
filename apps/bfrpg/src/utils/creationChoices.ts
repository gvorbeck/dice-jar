/** What a step back in character creation does to the later choices. */

import type { Character } from '../types/index.ts';
import { isEquipmentRestricted } from './equipment.ts';
import { getCurrencyTypeFromAbbreviation, updateCharacterCurrency } from './currency.ts';
import { getClassById, getRaceById } from './character.ts';
import { calculateHitDie } from './hitDice.ts';

// Note: Using direct imports here to avoid circular dependency with barrel file

// ============================================================================
// CREATION CHOICES
// ============================================================================

/** A step back in creation can leave a roll on the wrong hit die, or gear the new race or class cannot use. */
export function fitEarlierChoices(previous: Character, next: Character): { character: Character; refunded: string[] } {
  let character = next;
  if (calculateHitDie(previous) !== calculateHitDie(next)) {
    character = { ...character, hp: { ...character.hp, current: 0, max: 0 } };
  }

  if (previous.race === next.race && previous.class === next.class) return { character, refunded: [] };

  const characterClass = getClassById(next.class);
  const restrictionData = { race: getRaceById(next.race), classes: characterClass ? [characterClass] : [], currency: 0 };
  const unusable = character.equipment.filter((item) => isEquipmentRestricted(item, restrictionData).restricted);

  for (const item of unusable) {
    const key = getCurrencyTypeFromAbbreviation(item.costCurrency) as keyof Character['currency'];
    character = updateCharacterCurrency(character, key, (character.currency[key] ?? 0) + item.costValue * item.amount);
  }

  return {
    character: { ...character, equipment: character.equipment.filter((item) => !unusable.includes(item)) },
    refunded: unusable.map((item) => item.name),
  };
}
