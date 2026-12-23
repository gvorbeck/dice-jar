/**
 * Magic utilities - consolidated from spells.ts, cantrips.ts, spellSystem.ts, and encounterUtils.ts
 * Contains spell management, cantrip handling, and encounter generation
 */

import { clamp } from '@dice-jar/clamp';
import type { Character, Cantrip, Spell } from '@/types/character';
import type { Monster } from '@/types/monsters';
import type { GameCombatant } from '@/types/game';
import type { SpellTypeInfo } from '@/types/spells';
import cantripData from '@/data/magic/cantrips.json';
import { CHARACTER_CLASSES } from '@/constants/gameRules';
import { GAME_MECHANICS } from './mechanics.ts';
import { monsterToCombatant } from './content.ts';
import { loadSpellsForClass, loadAllFirstLevelSpells, loadAllSpells } from '../services/dataLoader.ts';
// Note: Using direct import here to avoid circular dependency with barrel file
import { roll, shuffle } from '@dice-jar/dice';
import { canUseCantrips, getSpellcastingAbilityModifier } from './character.ts';
import { allClasses } from '@/data/classes/index';

// ============================================================================
// SPELL CONSTANTS
// ============================================================================

const SPELL_CONSTANTS = {
  // Success rate calculations
  BASE_SUCCESS_RATE: 15,
  SUCCESS_RATE_PER_LEVEL: 5,
  SPELL_LEVEL_PENALTY: 10,
  MIN_SUCCESS_RATE: 5,
  MAX_SUCCESS_RATE: 95,

  // Encounter constants
  ENCOUNTER_CHANCE: 1, // 1 in 6

  // Timing constants
  GENERATION_DELAY: 500,
  RESULT_DELAY: 300,
} as const;

// ============================================================================
// SPELL LOADING
// ============================================================================

export async function getFirstLevelSpellsForClass(classId: string): Promise<Spell[]> {
  if (classId === 'all') {
    return await loadAllFirstLevelSpells();
  }
  return await loadSpellsForClass(classId, 1);
}

export async function getAllSpellsForCustomClass(): Promise<Spell[]> {
  return await loadAllSpells();
}

// ============================================================================
// SPELL CALCULATIONS
// ============================================================================

export function calculateSpellSuccessRate(
  casterLevel: number,
  intelligenceScore: number,
  bonusModifier: number = 0,
  spellLevel: number = 1,
): number {
  const baseRate = SPELL_CONSTANTS.BASE_SUCCESS_RATE + SPELL_CONSTANTS.SUCCESS_RATE_PER_LEVEL * casterLevel + intelligenceScore;

  const spellPenalty = spellLevel * SPELL_CONSTANTS.SPELL_LEVEL_PENALTY;
  const totalRate = baseRate - spellPenalty + bonusModifier;

  return clamp(totalRate, SPELL_CONSTANTS.MIN_SUCCESS_RATE, SPELL_CONSTANTS.MAX_SUCCESS_RATE);
}

export function calculateSpellCost(spellLevel: number, baseCostPerLevel: number = 50, costReductionPercent: number = 0): number {
  const baseCost = spellLevel * baseCostPerLevel;
  return Math.floor(baseCost * (1 - costReductionPercent / 100));
}

export function calculateSpellTime(
  spellLevel: number,
  baseTimePerLevel: number = 1,
  timeReductionPercent: number = 0,
  minTimeDays: number = 1,
): number {
  const baseDays = spellLevel * baseTimePerLevel;
  return Math.max(minTimeDays, Math.floor(baseDays * (1 - timeReductionPercent / 100)));
}

export function formatSpellLevel(level: number): string {
  const suffix = level === 1 ? 'st' : level === 2 ? 'nd' : level === 3 ? 'rd' : 'th';

  return `${level}${suffix}`;
}

// ============================================================================
// CANTRIP UTILITIES
// ============================================================================

export function getAvailableCantrips(character: Character): Cantrip[] {
  // Note: Import moved to avoid circular dependency
  const isCustomClass = (classId: string): boolean => {
    return !allClasses.find((cls: { id: string }) => cls.id === classId);
  };

  const hasSpells = (char: Character): boolean => {
    return !!(char.spells && char.spells.length > 0);
  };

  const getClassType = (classId: string): string | undefined => {
    const classData = allClasses.find((cls: { id: string; classType?: string }) => cls.id === classId);
    return classData?.classType;
  };

  // Map the character's class to the appropriate cantrip class
  // 1. Custom classes with spells get magic-user cantrips
  // 2. Standard classes use their classType (e.g., fighter-magic-user -> magic-user)
  // 3. Fall back to the class id itself
  let mappedClass: string;
  if (isCustomClass(character.class) && hasSpells(character)) {
    mappedClass = 'magic-user';
  } else {
    // Use classType for combination classes (e.g., fighter-magic-user has classType "magic-user")
    const classType = getClassType(character.class);
    mappedClass = classType || character.class;
  }

  return cantripData.filter((cantrip) => cantrip.classes.includes(mappedClass));
}

export function getSpellTypeInfo(character: Character): SpellTypeInfo {
  // Note: Minimal duplicate functions to avoid circular dependency
  const isCustomClass = (classId: string): boolean => {
    return !allClasses.find((cls: { id: string }) => cls.id === classId);
  };

  const hasSpells = (char: Character): boolean => {
    return !!(char.spells && char.spells.length > 0);
  };

  const getClassType = (classId: string): string | undefined => {
    const classData = allClasses.find((cls: { id: string; classType?: string }) => cls.id === classId);
    return classData?.classType;
  };

  // Check for custom classes first - default to arcane (Intelligence)
  const hasCustomSpellcaster = isCustomClass(character.class) && hasSpells(character);

  // Get the class type
  const classType = getClassType(character.class);
  const hasDivineClasses = classType === CHARACTER_CLASSES.CLERIC;
  const hasArcaneClasses = hasCustomSpellcaster || classType === CHARACTER_CLASSES.MAGIC_USER;

  const isOrisons = hasDivineClasses && !hasArcaneClasses;

  let abilityScore: SpellTypeInfo['abilityScore'];
  if (hasDivineClasses && hasArcaneClasses) {
    abilityScore = 'Intelligence/Wisdom';
  } else if (hasDivineClasses) {
    abilityScore = 'Wisdom';
  } else {
    abilityScore = 'Intelligence';
  }

  return {
    type: isOrisons ? 'orisons' : 'cantrips',
    singular: isOrisons ? 'orison' : 'cantrip',
    capitalized: isOrisons ? 'Orisons' : 'Cantrips',
    capitalizedSingular: isOrisons ? 'Orison' : 'Cantrip',
    abilityScore,
  };
}

export function getCantripOptions(availableCantrips: Cantrip[], knownCantrips: Cantrip[]) {
  const availableToAdd = availableCantrips.filter((cantrip) => !knownCantrips.some((known) => known.name === cantrip.name));

  return availableToAdd.map((cantrip) => ({
    value: cantrip.name,
    label: cantrip.name,
  }));
}

export function assignStartingCantrips(character: Character): Cantrip[] {
  // Don't auto-assign if character already has cantrips (manual selection)
  if (character.cantrips && character.cantrips.length > 0) {
    return character.cantrips;
  }

  // Check if any class can cast spells
  const hasSpellcaster = canUseCantrips(character);
  if (!hasSpellcaster) {
    return [];
  }

  // Get relevant ability modifier
  const abilityBonus = getSpellcastingAbilityModifier(character);

  // Roll 1d4 + ability bonus for number of starting cantrips
  const rollResult = roll('1d4');
  const numCantrips = Math.max(0, rollResult.total + abilityBonus);

  if (numCantrips === 0) {
    return [];
  }

  // Get available cantrips and randomly select
  const availableCantrips = getAvailableCantrips(character);
  const selectedCantrips: Cantrip[] = [];

  const shuffled = shuffle(availableCantrips);
  for (let i = 0; i < Math.min(numCantrips, shuffled.length); i++) {
    const cantrip = shuffled[i];
    if (cantrip) {
      selectedCantrips.push(cantrip);
    }
  }

  return selectedCantrips;
}

// ============================================================================
// ENCOUNTER UTILITIES
// ============================================================================

export function rollForEncounter(): boolean {
  return roll('1d6').total === SPELL_CONSTANTS.ENCOUNTER_CHANCE;
}

/** The row a roll names: the first row belongs to the lowest result the dice can give. */
export function getRandomTableResult<T>(table: readonly T[], dice: string): T | null {
  const lowest = parseInt(dice, 10);
  return table[roll(dice).total - lowest] ?? null;
}

function parseCreatureName(encounterName: string): string {
  let baseName = encounterName;

  // Handle "NPC Party" encounters
  if (baseName.includes('NPC Party:')) {
    baseName = baseName.replace('NPC Party: ', '');
  }

  // Remove special ability indicators (*)
  baseName = baseName.replace(/\*/g, '');

  return baseName.trim();
}

// Table rows that name a monster another way: the monster entry, and which of its variants.
const ENCOUNTER_ALIASES: Record<string, readonly [string, number?]> = {
  'alicorn (see unicorn)': ['unicorn', 1],
  'basilisk, greater': ['basilisk', 1],
  'bat, giant': ['bat', 1],
  'boar, wild': ['boar'],
  'crocodile, giant': ['crocodile', 2],
  'deceiver, greater': ['deceiver', 1],
  'flicker beast': ['blink dog'],
  'giant rat': ['rat', 1],
  'lizard man, subterranean': ['lizard man', 1],
  'snake, cobra': ['snake, spitting cobra'],
  'snake, giant python': ['snake, python'],
  'toad, giant (see frog, giant)': ['frog, giant'],
  'wolf, dire': ['wolf', 1],
};

// Entries carry their other names in brackets and a mark for special abilities, which the tables leave out.
const monsterKey = (name: string) =>
  name
    .replace(/\(.*?\)|\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export function findEncounterMonster(encounterName: string, monsters: readonly Monster[]) {
  const [key, variant = 0] = ENCOUNTER_ALIASES[encounterName.replace(/\*/g, '').toLowerCase()] ?? [monsterKey(encounterName)];
  const monster = monsters.find((m) => monsterKey(m.name) === key);
  return monster ? { monster, variant } : null;
}

export function createCombatantFromEncounter(encounterName: string, monsters: readonly Monster[]): GameCombatant {
  const found = findEncounterMonster(encounterName, monsters);

  const stats = found && monsterToCombatant(found.monster, found.variant);

  return {
    name: parseCreatureName(encounterName),
    // People have no monster entry: they start unarmored.
    ac: stats ? stats.ac : GAME_MECHANICS.DEFAULT_UNARMORED_AC,
    ...(stats && { hp: stats.hp }),
    initiative: 0, // Will be rolled during combat
    isPlayer: false,
  };
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
