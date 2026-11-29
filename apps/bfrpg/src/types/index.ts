/**
 * Barrel file for all TypeScript types
 *
 * This file re-exports all types from their respective modules,
 * allowing imports like: import { CurrencyKey, Character } from './index.ts'
 * instead of: import { CurrencyKey } from './game.ts'
 */

// Character types
export type {
  AbilityScore,
  Spell,
  Cantrip,
  ScrollCreationProject,
  Character,
  RaceRequirement,
  SpecialAbility,
  Race,
  Class,
  BaseStepProps,
  SkillKey,
  SkillClassKey,
  TwoHPClass,
  SpellSystemType,
  RacialModificationInfo,
  HPGainResult,
} from './character.ts';

// Game and currency types
export type {
  GameCombatant,
  GamePlayer,
  Game,
  CurrencyKey,
  CurrencyType,
  TreasureTypeConfig,
  CoinConfig,
  CombatCharacterData,
  CombatantHP,
  CombatantWithInitiative,
  TreasureResult,
  TreasureType,
  LairTreasureType,
  IndividualTreasureType,
  UnguardedTreasureLevel,
  SkillTableRow,
  ClassSkillData,
} from './game.ts';

// UI types
export type { BaseButtonProps } from './ui.ts';

// Encounter types
export type { EncounterType, CityType, DungeonLevel, WildernessType } from './encounters.ts';

// Configuration types
export type { ServiceErrorOptions } from './config.ts';

// Spell types
export type { SpellWithCategory, SpellTypeInfo } from './spells.ts';

// Monster types
export type { MonsterStats, Monster, MonsterWithCategory } from './monsters.ts';

// Validation types
export type { CharacterValidationPipeline } from './validation.ts';

// Equipment types
export type { Equipment, EquipmentPack, PackApplicationResult, RestrictionData, RestrictionResult } from './equipment.ts';
