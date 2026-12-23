/** What a character wears and carries. */

import type { Character, Equipment } from '../types/index.ts';
import { GAME_MECHANICS } from './mechanics.ts';
import { CAPACITY_ROUNDING_FACTOR, cleanEquipmentArray, getProtectionBonus, isWornArmor, isWornShield } from './equipment.ts';
import { calculateCoinWeight, calculateTotalCoinCount } from './currency.ts';
import { getRaceById } from './character.ts';
import { calculateModifier } from './abilityScores.ts';

// Note: Using direct imports here to avoid circular dependency with barrel file

// ============================================================================
// EQUIPMENT TYPE GUARDS & CALCULATIONS
// ============================================================================

const parseShieldBonus = (shieldAC: string | number, itemName: string): number => {
  if (typeof shieldAC === 'string' && /^\+?\d/.test(shieldAC)) {
    const bonusValue = parseInt(shieldAC.replace(/^\+/, ''), 10);
    if (isNaN(bonusValue)) {
      console.warn(`Invalid shield AC value for ${itemName}: ${shieldAC}`);
      return 0;
    }
    return bonusValue;
  } else if (typeof shieldAC === 'number' && shieldAC > 0) {
    return shieldAC;
  }
  return 0;
};

interface EquipmentLike {
  name: string;
  wearing?: boolean;
  AC?: number | string;
  missileAC?: string;
  acBonus?: number;
  category?: string;
}

const isEquipmentArray = (equipment: unknown[]): equipment is Equipment[] => {
  return equipment.every(
    (item): item is Equipment => typeof item === 'object' && item !== null && 'name' in item && typeof item.name === 'string',
  );
};

/** The stored modifier of an ability, or the one its score gives when the sheet has none. */
export const getAbilityModifier = (
  character: { abilities?: Partial<Record<keyof Character['abilities'], { value: number; modifier?: number }>> },
  ability: keyof Character['abilities'],
): number => {
  const score = character.abilities?.[ability];
  return score ? (score.modifier ?? calculateModifier(score.value)) : 0;
};

/** Armor, any shield, and the Dexterity bonus or penalty (Core Rules, p. 4); a monster has no ability scores, so no bonus. A shield may give a different bonus against missiles (Armor and Shields, p. 1-2). */
function armorClassAgainst(character: Character | { equipment?: EquipmentLike[] }, attack: 'melee' | 'missile'): number {
  const dexterityBonus = 'abilities' in character ? getAbilityModifier(character, 'dexterity') : 0;
  const equipment = character.equipment;
  if (!Array.isArray(equipment)) {
    return GAME_MECHANICS.DEFAULT_UNARMORED_AC + dexterityBonus;
  }

  if (!isEquipmentArray(equipment)) {
    console.warn('Invalid equipment array passed to calculateArmorClass');
    return GAME_MECHANICS.DEFAULT_UNARMORED_AC + dexterityBonus;
  }

  // A thick skin or shell counts until worn armor is better (New Races Supplement p. 2).
  const race = 'race' in character ? getRaceById(character.race) : undefined;
  const naturalAC = race?.specialAbilities.find((ability) => ability.effects?.naturalArmor)?.effects?.naturalArmor?.baseAC;
  let baseAC = naturalAC ?? GAME_MECHANICS.DEFAULT_UNARMORED_AC;
  let shieldBonus = 0;

  const wornArmor = equipment.find(isWornArmor);
  if (wornArmor && typeof wornArmor.AC === 'number') {
    baseAC = naturalAC ? Math.max(naturalAC, wornArmor.AC) : wornArmor.AC;
  }

  const wornShields = equipment.filter(isWornShield);
  wornShields.forEach((shield) => {
    const bonus = attack === 'missile' ? (shield.missileAC ?? shield.AC) : shield.AC;
    shieldBonus += parseShieldBonus(bonus ?? 0, shield.name ?? 'Unknown Shield');
  });

  return baseAC + shieldBonus + getProtectionBonus(equipment) + dexterityBonus;
}

/** Armor Class against melee attacks. */
export const calculateArmorClass = (character: Character | { equipment?: EquipmentLike[] }): number =>
  armorClassAgainst(character, 'melee');

/** Armor Class against missile attacks: a buckler gives no bonus and a tower shield +3 (Armor and Shields, p. 1-2). */
export const calculateMissileArmorClass = (character: Character | { equipment?: EquipmentLike[] }): number =>
  armorClassAgainst(character, 'missile');

/** Light and heavy load in pounds: the race's figures, plus 10% for each point of Strength bonus and minus 20% for each of penalty (Core Rules, p. 42). */
export function getCarryingCapacity(character: Character) {
  const baseCapacity = getRaceById(character.race)?.carryingCapacity || {
    light: 60,
    heavy: 150,
    strengthModifier: { positive: 0.1, negative: 0.2 },
  };
  const strMod = getAbilityModifier(character, 'strength');
  const { positive, negative } = baseCapacity.strengthModifier;
  const capacityMultiplier = strMod >= 0 ? 1 + strMod * positive : 1 + strMod * negative;
  const round = (pounds: number) => Math.round((pounds * capacityMultiplier) / CAPACITY_ROUNDING_FACTOR) * CAPACITY_ROUNDING_FACTOR;
  return { light: round(baseCapacity.light), heavy: round(baseCapacity.heavy) };
}

// The custom form saved an animal as 'animal' before it used the category of the equipment list.
export const isBeast = (item: Equipment) => item.category === 'beasts-of-burden' || item.category === 'animal';

/**
 * What a character carries against what they can carry: gear (a beast of burden is not carried) plus coins unless the sheet turns
 * their weight off, against the character's own capacity plus the beasts' (Core Rules, p. 42). The one source for the Weight panel and movement.
 * shortcut: the book gives each animal its own load and says nothing on who carries what, so gear is pooled with the animals' capacity; split it per item if players ask.
 */
export function getCharacterLoad(character: Character) {
  const items = cleanEquipmentArray(character.equipment ?? []);
  const equipmentWeight = items.filter((item) => !isBeast(item)).reduce((sum, item) => sum + item.weight * item.amount, 0);
  const coinWeight = character.settings?.useCoinWeight !== false ? calculateCoinWeight(calculateTotalCoinCount(character.currency)) : 0;
  const pc = getCarryingCapacity(character);
  const beasts = items
    .filter(isBeast)
    .reduce(
      (sum, item) => ({ light: sum.light + (item.lowCapacity || 0) * item.amount, heavy: sum.heavy + (item.capacity || 0) * item.amount }),
      { light: 0, heavy: 0 },
    );
  return {
    equipmentWeight,
    coinWeight,
    weight: equipmentWeight + coinWeight,
    pc,
    beasts,
    light: pc.light + beasts.light,
    heavy: pc.heavy + beasts.heavy,
  };
}

/** Speed by the armor worn, and 10' less when heavily loaded; the armor's own weight counts toward the load (Core Rules, p. 42). */
export function calculateMovementRate(character: Character): string {
  const equipment = character.equipment ?? [];
  const wornArmor = equipment.find(isWornArmor);
  const armorName = wornArmor?.name.toLowerCase() ?? '';

  // Magic armor moves one class better: magic leather as no armor, magic metal as leather (Core Rules, p. 42).
  const isMagic = /magic|\+\d/.test(armorName);
  const isMetal = /chain|scale|splint|plate|banded|mail/.test(armorName);

  let speed: string = GAME_MECHANICS.DEFAULT_MOVEMENT_RATE;
  if (wornArmor && isMetal) {
    speed = isMagic ? GAME_MECHANICS.LEATHER_ARMOR_MOVEMENT : GAME_MECHANICS.METAL_ARMOR_MOVEMENT;
  } else if (wornArmor && !isMagic) {
    speed = GAME_MECHANICS.LEATHER_ARMOR_MOVEMENT;
  }

  const load = getCharacterLoad(character);
  return load.weight > load.light ? `${parseInt(speed, 10) - 10}'` : speed;
}
