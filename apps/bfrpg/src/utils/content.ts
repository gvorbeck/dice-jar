/**
 * Game content utilities - consolidated from monsterToCombatant.ts, treasureDisplay.ts, and entire treasure/ folder
 * Contains monster utilities, treasure generation (BFRPG-compliant), and treasure display functions
 */

import type { Monster, MonsterStats } from '../types/index.ts';
import type {
  GameCombatant,
  TreasureResult,
  TreasureType,
  LairTreasureType,
  IndividualTreasureType,
  UnguardedTreasureLevel,
} from '../types/index.ts';
import { COIN_CONFIGS } from '../constants/index.ts';

// Note: Using direct import here to avoid circular dependency with barrel file
import { roll } from '@dice-jar/dice';

// ============================================================================
// MONSTER UTILITIES
// ============================================================================

function parseArmorClass(acString: string): number {
  // Extract the first number from the AC string
  const match = acString.match(/\d+/);
  return match ? parseInt(match[0], 10) : 11; // Default to AC 11 if parsing fails
}

export function monsterToCombatant(monster: Monster, variantIndex: number = 0): GameCombatant {
  let stats: MonsterStats;
  let name = monster.name;

  // Handle monsters with variants
  if (monster.variants && monster.variants.length > 0) {
    const variant = monster.variants[variantIndex];
    if (variant) {
      const [variantName, variantStats] = variant;
      stats = variantStats;
      // If variant has a name, append it to the monster name
      if (variantName && variantName.trim()) {
        name = `${monster.name} (${variantName})`;
      }
    } else {
      // Fallback to first variant if index is out of bounds
      const firstVariant = monster.variants[0];
      if (firstVariant) {
        const [variantName, variantStats] = firstVariant;
        stats = variantStats;
        if (variantName && variantName.trim()) {
          name = `${monster.name} (${variantName})`;
        }
      } else {
        // If somehow no variants exist, create default stats
        stats = {
          ac: '11',
          hitDice: '1',
          numAttacks: '1',
          damage: '1d6',
          movement: "30'",
          numAppear: '1',
          saveAs: 'Fighter: 1',
          morale: '7',
          treasure: 'None',
          xp: '10',
        };
      }
    }
  } else {
    // For monsters without variants, use monster properties directly
    stats = {
      ac: monster.ac || '11',
      hitDice: monster.hitDice || '1',
      numAttacks: monster.numAttacks || '1',
      damage: monster.damage || '1d6',
      movement: monster.movement || "30'",
      numAppear: monster.numAppear || '1',
      saveAs: monster.saveAs || 'Fighter: 1',
      morale: monster.morale || '7',
      treasure: monster.treasure || 'None',
      xp: monster.xp || '10',
    };
  }

  return {
    name,
    ac: parseArmorClass(stats.ac),
    initiative: 0, // Will be rolled when combat starts
  };
}

// ============================================================================
// TREASURE SYSTEM - BFRPG COMPLIANT
// ============================================================================

/**
 * Magic items found: how many (a number or dice), which column of the Magic Item table to roll on, and any items added on top
 * ("any 1d4 + 1 scroll"). Core Rules pp. 164-166. A `chance` of 0 never finds any.
 */
type MagicKind = 'any' | 'weapon-or-armor' | 'no-weapons' | 'potion' | 'scroll';
interface MagicConfig {
  chance: number;
  count: string | number;
  kind?: MagicKind;
  plus?: ('potion' | 'scroll')[];
}

/** The dragon a Type H treasure belongs to: its age category (1 to 7) and its hit dice. */
export interface Dragon {
  age: number;
  hitDice: number;
}

interface TreasureConfig {
  copper: { chance: number; amount: string };
  silver: { chance: number; amount: string };
  electrum: { chance: number; amount: string };
  gold: { chance: number; amount: string };
  platinum: { chance: number; amount: string };
  gems: { chance: number; amount: string };
  jewelry: { chance: number; amount: string };
  magic: MagicConfig;
}

interface IndividualTreasureConfig {
  copper: { amount: string; chance?: number };
  silver: { amount: string; chance?: number };
  electrum: { amount: string; chance?: number };
  gold: { amount: string; chance?: number };
  platinum: { amount: string; chance?: number };
  gems: { amount: string; chance?: number };
  jewelry: { amount: string; chance?: number };
  magic: MagicConfig;
}

// BFRPG-compliant treasure tables. Coin amounts are in hundreds of coins unless noted, so '5d6*100' is Type A copper (Core Rules, p. 164; unguarded, p. 165).
const LAIR_TREASURE_CONFIGS: Record<LairTreasureType, TreasureConfig> = {
  A: {
    copper: { chance: 50, amount: '5d6*100' },
    silver: { chance: 60, amount: '5d6*100' },
    electrum: { chance: 40, amount: '5d4*100' },
    gold: { chance: 70, amount: '10d6*100' },
    platinum: { chance: 50, amount: '1d10*100' },
    gems: { chance: 50, amount: '6d6' },
    jewelry: { chance: 50, amount: '6d6' },
    magic: { chance: 30, count: 3 },
  },
  B: {
    copper: { chance: 75, amount: '5d10*100' },
    silver: { chance: 50, amount: '5d6*100' },
    electrum: { chance: 50, amount: '5d4*100' },
    gold: { chance: 50, amount: '3d6*100' },
    platinum: { chance: 0, amount: '0' },
    gems: { chance: 25, amount: '1d6' },
    jewelry: { chance: 25, amount: '1d6' },
    magic: { chance: 10, count: 1, kind: 'weapon-or-armor' },
  },
  C: {
    copper: { chance: 60, amount: '6d6*100' },
    silver: { chance: 60, amount: '5d4*100' },
    electrum: { chance: 30, amount: '2d6*100' },
    gold: { chance: 0, amount: '0' },
    platinum: { chance: 0, amount: '0' },
    gems: { chance: 25, amount: '1d4' },
    jewelry: { chance: 25, amount: '1d4' },
    magic: { chance: 15, count: '1d2' },
  },
  D: {
    copper: { chance: 30, amount: '4d6*100' },
    silver: { chance: 45, amount: '6d6*100' },
    electrum: { chance: 0, amount: '0' },
    gold: { chance: 90, amount: '5d8*100' },
    platinum: { chance: 0, amount: '0' },
    gems: { chance: 30, amount: '1d8' },
    jewelry: { chance: 30, amount: '1d8' },
    magic: { chance: 20, count: '1d2', plus: ['potion'] },
  },
  E: {
    copper: { chance: 30, amount: '2d8*100' },
    silver: { chance: 60, amount: '6d10*100' },
    electrum: { chance: 50, amount: '3d8*100' },
    gold: { chance: 50, amount: '4d10*100' },
    platinum: { chance: 0, amount: '0' },
    gems: { chance: 10, amount: '1d10' },
    jewelry: { chance: 10, amount: '1d10' },
    magic: { chance: 30, count: '1d4', plus: ['scroll'] },
  },
  F: {
    copper: { chance: 0, amount: '0' },
    silver: { chance: 40, amount: '3d8*100' },
    electrum: { chance: 50, amount: '4d8*100' },
    gold: { chance: 85, amount: '6d10*100' },
    platinum: { chance: 70, amount: '2d8*100' },
    gems: { chance: 20, amount: '2d12' },
    jewelry: { chance: 10, amount: '1d12' },
    magic: { chance: 35, count: '1d4', kind: 'no-weapons', plus: ['potion', 'scroll'] },
  },
  G: {
    copper: { chance: 0, amount: '0' },
    silver: { chance: 0, amount: '0' },
    electrum: { chance: 0, amount: '0' },
    gold: { chance: 90, amount: '4d6*1000' },
    platinum: { chance: 75, amount: '5d8*100' },
    gems: { chance: 25, amount: '3d6' },
    jewelry: { chance: 25, amount: '1d10' },
    magic: { chance: 50, count: '1d4', plus: ['scroll'] },
  },
  H: {
    copper: { chance: 0, amount: '8d10*100' }, // dragon treasure: the chances come from the dragon, see dragonTreasureConfig
    silver: { chance: 0, amount: '6d10*1000' },
    electrum: { chance: 0, amount: '3d10*1000' },
    gold: { chance: 0, amount: '5d8*1000' },
    platinum: { chance: 0, amount: '9d8*100' },
    gems: { chance: 0, amount: '1d100' },
    jewelry: { chance: 0, amount: '10d4' },
    magic: { chance: 0, count: '1d4', plus: ['potion', 'scroll'] },
  },
  I: {
    copper: { chance: 0, amount: '0' },
    silver: { chance: 0, amount: '0' },
    electrum: { chance: 0, amount: '0' },
    gold: { chance: 0, amount: '0' },
    platinum: { chance: 80, amount: '3d10*100' },
    gems: { chance: 50, amount: '2d6' },
    jewelry: { chance: 50, amount: '2d6' },
    magic: { chance: 15, count: 1 },
  },
  J: {
    copper: { chance: 45, amount: '3d8' },
    silver: { chance: 45, amount: '1d8' },
    electrum: { chance: 0, amount: '0' },
    gold: { chance: 0, amount: '0' },
    platinum: { chance: 0, amount: '0' },
    gems: { chance: 0, amount: '0' },
    jewelry: { chance: 0, amount: '0' },
    magic: { chance: 0, count: 0 },
  },
  K: {
    copper: { chance: 0, amount: '0' },
    silver: { chance: 90, amount: '2d10' },
    electrum: { chance: 35, amount: '1d8' },
    gold: { chance: 0, amount: '0' },
    platinum: { chance: 0, amount: '0' },
    gems: { chance: 0, amount: '0' },
    jewelry: { chance: 0, amount: '0' },
    magic: { chance: 0, count: 0 },
  },
  L: {
    copper: { chance: 0, amount: '0' },
    silver: { chance: 0, amount: '0' },
    electrum: { chance: 0, amount: '0' },
    gold: { chance: 0, amount: '0' },
    platinum: { chance: 0, amount: '0' },
    gems: { chance: 50, amount: '1d4' },
    jewelry: { chance: 0, amount: '0' },
    magic: { chance: 0, count: 0 },
  },
  // Type M has no magic items (Core Rules, p. 164)
  M: {
    copper: { chance: 0, amount: '0' },
    silver: { chance: 0, amount: '0' },
    electrum: { chance: 0, amount: '0' },
    gold: { chance: 90, amount: '4d10*100' },
    platinum: { chance: 90, amount: '2d8*1000' },
    gems: { chance: 55, amount: '5d4' },
    jewelry: { chance: 45, amount: '2d6' },
    magic: { chance: 0, count: 0 },
  },
  N: {
    copper: { chance: 0, amount: '0' },
    silver: { chance: 0, amount: '0' },
    electrum: { chance: 0, amount: '0' },
    gold: { chance: 0, amount: '0' },
    platinum: { chance: 0, amount: '0' },
    gems: { chance: 0, amount: '0' },
    jewelry: { chance: 0, amount: '0' },
    magic: { chance: 40, count: '2d4', kind: 'potion' },
  },
  O: {
    copper: { chance: 0, amount: '0' },
    silver: { chance: 0, amount: '0' },
    electrum: { chance: 0, amount: '0' },
    gold: { chance: 0, amount: '0' },
    platinum: { chance: 0, amount: '0' },
    gems: { chance: 0, amount: '0' },
    jewelry: { chance: 0, amount: '0' },
    magic: { chance: 50, count: '1d4', kind: 'scroll' },
  },
};

const INDIVIDUAL_TREASURE_CONFIGS: Record<IndividualTreasureType, IndividualTreasureConfig> = {
  P: {
    copper: { amount: '3d8' },
    silver: { amount: '0' },
    electrum: { amount: '0' },
    gold: { amount: '0' },
    platinum: { amount: '0' },
    gems: { amount: '0' },
    jewelry: { amount: '0' },
    magic: { chance: 0, count: 0 },
  },
  Q: {
    copper: { amount: '0' },
    silver: { amount: '3d6' },
    electrum: { amount: '0' },
    gold: { amount: '0' },
    platinum: { amount: '0' },
    gems: { amount: '0' },
    jewelry: { amount: '0' },
    magic: { chance: 0, count: 0 },
  },
  R: {
    copper: { amount: '0' },
    silver: { amount: '0' },
    electrum: { amount: '2d6' },
    gold: { amount: '0' },
    platinum: { amount: '0' },
    gems: { amount: '0' },
    jewelry: { amount: '0' },
    magic: { chance: 0, count: 0 },
  },
  S: {
    copper: { amount: '0' },
    silver: { amount: '0' },
    electrum: { amount: '0' },
    gold: { amount: '2d4' },
    platinum: { amount: '0' },
    gems: { amount: '0' },
    jewelry: { amount: '0' },
    magic: { chance: 0, count: 0 },
  },
  T: {
    copper: { amount: '0' },
    silver: { amount: '0' },
    electrum: { amount: '0' },
    gold: { amount: '0' },
    platinum: { amount: '1d6' },
    gems: { amount: '0' },
    jewelry: { amount: '0' },
    magic: { chance: 0, count: 0 },
  },
  U: {
    copper: { amount: '1d20', chance: 50 },
    silver: { amount: '1d20', chance: 50 },
    electrum: { amount: '0' },
    gold: { amount: '1d20', chance: 25 },
    platinum: { amount: '0' },
    gems: { amount: '1d4', chance: 5 },
    jewelry: { amount: '1d4', chance: 5 },
    magic: { chance: 2, count: 1 },
  },
  V: {
    copper: { amount: '0' },
    silver: { amount: '1d20', chance: 25 },
    electrum: { amount: '1d20', chance: 25 },
    gold: { amount: '1d20', chance: 50 },
    platinum: { amount: '1d20', chance: 25 },
    gems: { amount: '1d4', chance: 10 },
    jewelry: { amount: '1d4', chance: 10 },
    magic: { chance: 5, count: 1 },
  },
};

const UNGUARDED_TREASURE_CONFIGS: Record<UnguardedTreasureLevel, TreasureConfig> = {
  1: {
    copper: { chance: 75, amount: '1d8*100' },
    silver: { chance: 50, amount: '1d6*100' },
    electrum: { chance: 25, amount: '1d4*100' },
    gold: { chance: 7, amount: '1d4*100' },
    platinum: { chance: 1, amount: '1d4*100' },
    gems: { chance: 7, amount: '1d4' },
    jewelry: { chance: 3, amount: '1d4' },
    magic: { chance: 2, count: 1 },
  },
  2: {
    copper: { chance: 50, amount: '1d10*100' },
    silver: { chance: 50, amount: '1d8*100' },
    electrum: { chance: 25, amount: '1d6*100' },
    gold: { chance: 20, amount: '1d6*100' },
    platinum: { chance: 2, amount: '1d4*100' },
    gems: { chance: 10, amount: '1d6' },
    jewelry: { chance: 7, amount: '1d4' },
    magic: { chance: 5, count: 1 },
  },
  3: {
    copper: { chance: 30, amount: '2d6*100' },
    silver: { chance: 50, amount: '1d10*100' },
    electrum: { chance: 25, amount: '1d8*100' },
    gold: { chance: 50, amount: '1d6*100' },
    platinum: { chance: 4, amount: '1d4*100' },
    gems: { chance: 15, amount: '1d6' },
    jewelry: { chance: 7, amount: '1d6' },
    magic: { chance: 8, count: 1 },
  },
  4: {
    copper: { chance: 20, amount: '3d6*100' },
    silver: { chance: 50, amount: '2d6*100' },
    electrum: { chance: 25, amount: '1d10*100' },
    gold: { chance: 50, amount: '2d6*100' },
    platinum: { chance: 8, amount: '1d4*100' },
    gems: { chance: 20, amount: '1d8' },
    jewelry: { chance: 10, amount: '1d6' },
    magic: { chance: 12, count: 1 },
  },
  5: {
    copper: { chance: 20, amount: '3d6*100' },
    silver: { chance: 50, amount: '2d6*100' },
    electrum: { chance: 25, amount: '1d10*100' },
    gold: { chance: 50, amount: '2d6*100' },
    platinum: { chance: 8, amount: '1d4*100' },
    gems: { chance: 20, amount: '1d8' },
    jewelry: { chance: 10, amount: '1d6' },
    magic: { chance: 12, count: 1 },
  },
  6: {
    copper: { chance: 15, amount: '4d6*100' },
    silver: { chance: 50, amount: '3d6*100' },
    electrum: { chance: 25, amount: '1d12*100' },
    gold: { chance: 70, amount: '2d8*100' },
    platinum: { chance: 15, amount: '1d4*100' },
    gems: { chance: 30, amount: '1d8' },
    jewelry: { chance: 15, amount: '1d6' },
    magic: { chance: 16, count: 1 },
  },
  7: {
    copper: { chance: 15, amount: '4d6*100' },
    silver: { chance: 50, amount: '3d6*100' },
    electrum: { chance: 25, amount: '1d12*100' },
    gold: { chance: 70, amount: '2d8*100' },
    platinum: { chance: 15, amount: '1d4*100' },
    gems: { chance: 30, amount: '1d8' },
    jewelry: { chance: 15, amount: '1d6' },
    magic: { chance: 16, count: 1 },
  },
  8: {
    copper: { chance: 10, amount: '5d6*100' },
    silver: { chance: 50, amount: '5d6*100' },
    electrum: { chance: 25, amount: '2d8*100' },
    gold: { chance: 75, amount: '4d6*100' },
    platinum: { chance: 30, amount: '1d4*100' },
    gems: { chance: 40, amount: '1d8' },
    jewelry: { chance: 30, amount: '1d8' },
    magic: { chance: 20, count: 1 },
  },
};

// Gem Type, d% (Core Rules, p. 165): each row holds up to its `upTo`. A Jewel (5,000 gp) comes only from the optional value
// adjustment, which is not used here, so a roll of 96 to 00 is a Gem.
const GEM_TYPES = [
  { name: 'Ornamental', baseValue: 10, upTo: 20 },
  { name: 'Semiprecious', baseValue: 50, upTo: 45 },
  { name: 'Fancy', baseValue: 100, upTo: 75 },
  { name: 'Precious', baseValue: 500, upTo: 95 },
  { name: 'Gem', baseValue: 1000, upTo: 100 },
];

// Magic Item, d% (Core Rules, pp. 165-166), by column: the upper roll of each type. 100 is the book's 00.
const MAGIC_ITEM_TABLES: Record<'any' | 'weapon-or-armor' | 'no-weapons', [upTo: number, type: string][]> = {
  any: [
    [25, 'Weapon'],
    [35, 'Armor'],
    [55, 'Potion'],
    [85, 'Scroll'],
    [90, 'Wand, Staff, or Rod'],
    [97, 'Miscellaneous Item'],
    [100, 'Rare Item'],
  ],
  'weapon-or-armor': [
    [70, 'Weapon'],
    [100, 'Armor'],
  ],
  'no-weapons': [
    [12, 'Armor'],
    [40, 'Potion'],
    [79, 'Scroll'],
    [86, 'Wand, Staff, or Rod'],
    [96, 'Miscellaneous Item'],
    [100, 'Rare Item'],
  ],
};

// Generation functions
function generateCurrency(config: TreasureConfig | IndividualTreasureConfig, result: TreasureResult): void {
  const currencies = ['copper', 'silver', 'electrum', 'gold', 'platinum'] as const;

  currencies.forEach((currency) => {
    const currencyConfig = config[currency];
    if (currencyConfig.amount !== '0') {
      // Handle individual treasure (no chance roll needed)
      if (!('chance' in currencyConfig) || currencyConfig.chance === undefined) {
        const amount = roll(currencyConfig.amount).total;
        result[currency] = amount;
        if (amount > 0) {
          result.breakdown.push(`${currency}: ${amount} pieces`);
        }
      } else {
        // Handle lair/unguarded treasure (chance roll required)
        if (roll('1d100').total <= currencyConfig.chance) {
          const amount = roll(currencyConfig.amount).total;
          result[currency] = amount;
          result.breakdown.push(`${currency}: ${amount} pieces`);
        }
      }
    }
  });
}

function generateGem(): string {
  const rolled = roll('1d100').total;
  const gemType = GEM_TYPES.find((type) => rolled <= type.upTo) ?? GEM_TYPES[GEM_TYPES.length - 1]!;
  return `${gemType.name === 'Gem' ? 'Gem' : `${gemType.name} gem`} (${gemType.baseValue} gp)`;
}

// Standard items of jewelry are valued at 2d8 x 100 gp (Core Rules, p. 165).
function generateJewelry(): string {
  return `Jewelry Piece (${roll('2d8*100').total} gp)`;
}

function magicItemOfType(kind: 'any' | 'weapon-or-armor' | 'no-weapons'): string {
  const rolled = roll('1d100').total;
  const type = MAGIC_ITEM_TABLES[kind].find(([upTo]) => rolled <= upTo)![1];
  return `${type} (identify required)`;
}

function generateGemsAndJewelry(config: TreasureConfig, result: TreasureResult): void {
  // Gems
  if (roll('1d100').total <= config.gems.chance) {
    const gemCount = roll(config.gems.amount).total;
    for (let i = 0; i < gemCount; i++) {
      result.gemsAndJewelry.push(generateGem());
    }
    result.breakdown.push(`Gems: ${gemCount} generated`);
  }

  // Jewelry
  if (roll('1d100').total <= config.jewelry.chance) {
    const jewelryCount = roll(config.jewelry.amount).total;
    for (let i = 0; i < jewelryCount; i++) {
      result.gemsAndJewelry.push(generateJewelry());
    }
    result.breakdown.push(`Jewelry: ${jewelryCount} generated`);
  }
}

function generateMagicItems(config: { magic: MagicConfig }, result: TreasureResult): void {
  const { chance, count, kind = 'any', plus = [] } = config.magic;
  if (chance === 0 || roll('1d100').total > chance) return;

  const found = typeof count === 'number' ? count : roll(count).total;
  for (let i = 0; i < found; i++) {
    result.magicItems.push(
      kind === 'potion' ? 'Potion (identify required)' : kind === 'scroll' ? 'Scroll (identify required)' : magicItemOfType(kind),
    );
  }
  for (const extra of plus) result.magicItems.push(`${extra === 'potion' ? 'Potion' : 'Scroll'} (identify required)`);
  result.breakdown.push(`Magic Items: ${found + plus.length} generated`);
}

// Type H, Core Rules p. 164: each coin kind has a chance of 35% at the second age category, 10 points more for each later one, to 85%
// at the seventh. Gems, jewelry and magic items have 5% per hit die. A hatchling (first category) usually has no treasure.
function dragonTreasureConfig({ age, hitDice }: Dragon): TreasureConfig {
  const base = LAIR_TREASURE_CONFIGS.H;
  const coins = age < 2 ? 0 : 15 + 10 * age;
  const other = age < 2 ? 0 : Math.min(100, 5 * hitDice);
  return {
    copper: { ...base.copper, chance: coins },
    silver: { ...base.silver, chance: coins },
    electrum: { ...base.electrum, chance: coins },
    gold: { ...base.gold, chance: coins },
    platinum: { ...base.platinum, chance: coins },
    gems: { ...base.gems, chance: other },
    jewelry: { ...base.jewelry, chance: other },
    magic: { ...base.magic, chance: other },
  };
}

function generateLairTreasure(type: LairTreasureType, dragon?: Dragon): TreasureResult {
  if (type === 'H' && !dragon) throw new Error('Type H is dragon treasure: give the dragon age category and hit dice');
  const result: TreasureResult = {
    type: 'Lair',
    level: type,
    copper: 0,
    silver: 0,
    electrum: 0,
    gold: 0,
    platinum: 0,
    gemsAndJewelry: [],
    magicItems: [],
    description: `Lair Treasure Type ${type}`,
    breakdown: [],
  };

  const config = type === 'H' && dragon ? dragonTreasureConfig(dragon) : LAIR_TREASURE_CONFIGS[type];

  generateCurrency(config, result);
  generateGemsAndJewelry(config, result);
  generateMagicItems(config, result);

  return result;
}

function generateIndividualTreasure(type: IndividualTreasureType): TreasureResult {
  const result: TreasureResult = {
    type: 'Individual',
    level: type,
    copper: 0,
    silver: 0,
    electrum: 0,
    gold: 0,
    platinum: 0,
    gemsAndJewelry: [],
    magicItems: [],
    description: `Individual Treasure Type ${type}`,
    breakdown: [],
  };

  const config = INDIVIDUAL_TREASURE_CONFIGS[type];

  generateCurrency(config, result);

  // Handle gems, jewelry, and magic for U and V types
  if (type === 'U' || type === 'V') {
    if (config.gems.chance && roll('1d100').total <= config.gems.chance) {
      const gemCount = roll(config.gems.amount).total;
      for (let i = 0; i < gemCount; i++) {
        result.gemsAndJewelry.push(generateGem());
      }
    }

    if (config.jewelry.chance && roll('1d100').total <= config.jewelry.chance) {
      const jewelryCount = roll(config.jewelry.amount).total;
      for (let i = 0; i < jewelryCount; i++) {
        result.gemsAndJewelry.push(generateJewelry());
      }
    }

    generateMagicItems(config, result);
  }

  return result;
}

function generateUnguardedTreasure(level: UnguardedTreasureLevel): TreasureResult {
  const result: TreasureResult = {
    type: 'Unguarded',
    level: level.toString(),
    copper: 0,
    silver: 0,
    electrum: 0,
    gold: 0,
    platinum: 0,
    gemsAndJewelry: [],
    magicItems: [],
    description: `Unguarded Treasure Level ${level}`,
    breakdown: [],
  };

  const config = UNGUARDED_TREASURE_CONFIGS[level];

  generateCurrency(config, result);
  generateGemsAndJewelry(config, result);
  generateMagicItems(config, result);

  return result;
}

export function generateTreasure(
  type: TreasureType,
  subtype: LairTreasureType | IndividualTreasureType | UnguardedTreasureLevel,
  dragon?: Dragon,
): TreasureResult {
  switch (type) {
    case 'lair':
      return generateLairTreasure(subtype as LairTreasureType, dragon);
    case 'individual':
      return generateIndividualTreasure(subtype as IndividualTreasureType);
    case 'unguarded':
      return generateUnguardedTreasure(subtype as UnguardedTreasureLevel);
    default:
      throw new Error(`Unknown treasure type: ${type}`);
  }
}

// ============================================================================
// TREASURE DISPLAY UTILITIES
// ============================================================================

export function formatTreasureResult(treasure: TreasureResult): string {
  const parts: string[] = [];

  // Add description
  parts.push(`**${treasure.description}**\n`);

  // Add coins
  const coins: string[] = [];
  if (treasure.platinum > 0) coins.push(`${treasure.platinum} pp`);
  if (treasure.gold > 0) coins.push(`${treasure.gold} gp`);
  if (treasure.electrum > 0) coins.push(`${treasure.electrum} ep`);
  if (treasure.silver > 0) coins.push(`${treasure.silver} sp`);
  if (treasure.copper > 0) coins.push(`${treasure.copper} cp`);

  if (coins.length > 0) {
    parts.push(`**Coins:** ${coins.join(', ')}`);
  }

  // Add gems and jewelry
  if (treasure.gemsAndJewelry.length > 0) {
    parts.push(`**Gems & Jewelry:**`);
    treasure.gemsAndJewelry.forEach((item) => {
      parts.push(`• ${item}`);
    });
  }

  // Add magic items
  if (treasure.magicItems.length > 0) {
    parts.push(`**Magic Items:**`);
    treasure.magicItems.forEach((item) => {
      parts.push(`• ${item}`);
    });
  }

  // Add breakdown if requested
  if (treasure.breakdown.length > 0) {
    parts.push(`\n**Generation Details:**`);
    treasure.breakdown.forEach((detail) => {
      parts.push(`• ${detail}`);
    });
  }

  return parts.join('\n');
}

export function getCoinsToDisplay(treasure: TreasureResult) {
  return COIN_CONFIGS.filter((coin) => {
    const key = coin.key as keyof Pick<TreasureResult, 'copper' | 'silver' | 'electrum' | 'gold' | 'platinum'>;
    return treasure[key] > 0;
  }).map((coin) => {
    const key = coin.key as keyof Pick<TreasureResult, 'copper' | 'silver' | 'electrum' | 'gold' | 'platinum'>;
    return {
      ...coin,
      amount: treasure[key],
    };
  });
}

export function hasCoins(treasure: TreasureResult): boolean {
  return COIN_CONFIGS.some((coin) => {
    const key = coin.key as keyof Pick<TreasureResult, 'copper' | 'silver' | 'electrum' | 'gold' | 'platinum'>;
    return treasure[key] > 0;
  });
}
