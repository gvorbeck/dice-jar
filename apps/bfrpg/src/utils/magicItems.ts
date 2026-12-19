import { roll } from '@dice-jar/dice';

// Magic item generation (Core Rules pp. 165-169). A table is a list of [upper roll, entry] rows; 100 is the book's 00.
type Table<T = string> = readonly (readonly [upTo: number, entry: T])[];

const pick = <T>(table: Table<T>, dice = '1d100'): T => {
  const rolled = roll(dice).total;
  return (table.find(([upTo]) => rolled <= upTo) ?? table[table.length - 1]!)[1];
};

export type MagicItemKind = 'any' | 'weapon-or-armor' | 'no-weapons' | 'potion' | 'scroll';

// Magic Item, d% (p. 165), by column: the upper roll of each type.
const KIND_TABLES: Record<'any' | 'weapon-or-armor' | 'no-weapons', Table> = {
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

const WEAPON_TYPES: Table = [
  [2, 'Great Axe'],
  [9, 'Battle Axe'],
  [11, 'Hand Axe'],
  [19, 'Shortbow'],
  [27, 'Shortbow Arrow'],
  [31, 'Longbow'],
  [35, 'Longbow Arrow'],
  [43, 'Light Quarrel'],
  [47, 'Heavy Quarrel'],
  [59, 'Dagger'],
  [65, 'Shortsword'],
  [79, 'Longsword'],
  [81, 'Scimitar'],
  [83, 'Two-Handed Sword'],
  [86, 'Warhammer'],
  [94, 'Mace'],
  [95, 'Maul'],
  [96, 'Pole Arm'],
  [97, 'Sling Bullet'],
  [100, 'Spear'],
];
const MISSILE_WEAPONS = new Set([
  'Shortbow',
  'Shortbow Arrow',
  'Longbow',
  'Longbow Arrow',
  'Light Quarrel',
  'Heavy Quarrel',
  'Sling Bullet',
]);

// Weapon Bonus, d% (p. 166), in the melee and the missile column. A special enemy asks for a roll on 1d6, "roll again" for another
// bonus and a special ability on 1d20.
interface WeaponBonus {
  text: string;
  enemy?: true;
  again?: true;
  cursed?: true;
}
const MELEE_BONUS: Table<WeaponBonus> = [
  [40, { text: '+1' }],
  [50, { text: '+2' }],
  [55, { text: '+3' }],
  [57, { text: '+4' }],
  [58, { text: '+5' }],
  [75, { text: '+1, +2', enemy: true }],
  [85, { text: '+1, +3', enemy: true }],
  [95, { text: '', again: true }],
  [98, { text: '-1 (cursed)', cursed: true }],
  [100, { text: '-2 (cursed)', cursed: true }],
];
const MISSILE_BONUS: Table<WeaponBonus> = [
  [46, { text: '+1' }],
  [58, { text: '+2' }],
  [64, { text: '+3' }],
  [82, { text: '+1, +2', enemy: true }],
  [94, { text: '+1, +3', enemy: true }],
  [98, { text: '-1 (cursed)', cursed: true }],
  [100, { text: '-2 (cursed)', cursed: true }],
];
const SPECIAL_ENEMIES = ['Dragons', 'Enchanted', 'Lycanthropes', 'Regenerators', 'Spell Users', 'Undead'];
const SPECIAL_ABILITIES: Table = [
  [9, 'Casts Light on Command'],
  [11, 'Charm Person'],
  [12, 'Drains Energy'],
  [16, 'Flames on Command'],
  [19, 'Locate Objects'],
  [20, 'Wishes'],
];

const ARMOR_TYPES: Table = [
  [9, 'Leather Armor'],
  [28, 'Chain Mail'],
  [43, 'Plate Mail'],
  [100, 'Shield'],
];
// Armor Bonus, d% (p. 166): a cursed roll is rolled again with the bonus reversed.
const ARMOR_BONUS: Table = [
  [50, '+1'],
  [80, '+2'],
  [90, '+3'],
  [95, 'cursed'],
  [100, 'cursed AC 11'],
];

const POTIONS: Table = [
  [3, 'Clairaudience'],
  [6, 'Clairvoyance'],
  [8, 'Cold Resistance'],
  [11, 'Control Animal'],
  [13, 'Control Dragon'],
  [16, 'Control Giant'],
  [19, 'Control Human'],
  [22, 'Control Plant'],
  [25, 'Control Undead'],
  [32, 'Delusion'],
  [35, 'Diminution'],
  [39, 'Fire Resistance'],
  [43, 'Flying'],
  [47, 'Gaseous Form'],
  [51, 'Giant Strength'],
  [55, 'Growth'],
  [59, 'Healing'],
  [63, 'Heroism'],
  [68, 'Invisibility'],
  [72, 'Invulnerability'],
  [76, 'Levitation'],
  [80, 'Longevity'],
  [84, 'Mind Reading'],
  [86, 'Poison'],
  [89, 'Polymorph Self'],
  [97, 'Speed'],
  [100, 'Treasure Finding'],
];

// Scrolls, d% (p. 167). A spell scroll holds the given number of spells; the level of each is rolled on the table of p. 172.
interface ScrollKind {
  name: string;
  spells?: number;
  map?: true;
}
const SCROLLS: Table<ScrollKind> = [
  [3, { name: 'Cleric Spell Scroll', spells: 1 }],
  [6, { name: 'Cleric Spell Scroll', spells: 2 }],
  [8, { name: 'Cleric Spell Scroll', spells: 3 }],
  [9, { name: 'Cleric Spell Scroll', spells: 4 }],
  [15, { name: 'Magic-User Spell Scroll', spells: 1 }],
  [20, { name: 'Magic-User Spell Scroll', spells: 2 }],
  [25, { name: 'Magic-User Spell Scroll', spells: 3 }],
  [29, { name: 'Magic-User Spell Scroll', spells: 4 }],
  [32, { name: 'Magic-User Spell Scroll', spells: 5 }],
  [34, { name: 'Magic-User Spell Scroll', spells: 6 }],
  [35, { name: 'Magic-User Spell Scroll', spells: 7 }],
  [40, { name: 'Cursed Scroll' }],
  [46, { name: 'Protection from Elementals' }],
  [56, { name: 'Protection from Lycanthropes' }],
  [61, { name: 'Protection from Magic' }],
  [75, { name: 'Protection from Undead' }],
  [85, { name: 'Map to Treasure Type A' }],
  [89, { name: 'Map to Treasure Type E' }],
  [92, { name: 'Map to Treasure Type G' }],
  [100, { name: 'Map to magic items', map: true }],
];
const SPELL_LEVELS: Table<number> = [
  [30, 1],
  [55, 2],
  [75, 3],
  [88, 4],
  [97, 5],
  [100, 6],
];

const WANDS_STAVES_RODS: Table = [
  [8, 'Rod of Cancellation'],
  [13, 'Snake Staff'],
  [17, 'Staff of Commanding'],
  [28, 'Staff of Healing'],
  [30, 'Staff of Power'],
  [34, 'Staff of Striking'],
  [35, 'Staff of Wizardry'],
  [40, 'Wand of Cold'],
  [45, 'Wand of Enemy Detection'],
  [50, 'Wand of Fear'],
  [55, 'Wand of Fireballs'],
  [60, 'Wand of Illusion'],
  [65, 'Wand of Lightning Bolts'],
  [73, 'Wand of Magic Detection'],
  [79, 'Wand of Paralysis'],
  [84, 'Wand of Polymorph'],
  [92, 'Wand of Secret Door Detection'],
  [100, 'Wand of Trap Detection'],
];

// Miscellaneous Items (pp. 167-168): d% picks an effect subtable, then the effect. Each effect names a column of the Form of Item table.
type FormColumn = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';
const MISC_SUBTABLES: Table<Table<readonly [effect: string, column: FormColumn]>> = [
  [
    57,
    [
      [1, ['Blasting', 'G']],
      [5, ['Blending', 'F']],
      [13, ['Cold Resistance', 'F']],
      [17, ['Comprehension', 'E']],
      [22, ['Control Animal', 'C']],
      [29, ['Control Human', 'C']],
      [35, ['Control Plant', 'C']],
      [37, ['Courage', 'G']],
      [40, ['Deception', 'F']],
      [52, ['Delusion', 'A']],
      [55, ['Djinni Summoning', 'C']],
      [56, ['Doom', 'G']],
      [67, ['Fire Resistance', 'F']],
      [80, ['Invisibility', 'F']],
      [85, ['Levitation', 'B']],
      [95, ['Mind Reading', 'C']],
      [97, ['Panic', 'G']],
      [100, ['Penetrating Vision', 'D']],
    ],
  ],
  [
    100,
    [
      [7, ['Protection +1', 'F']],
      [10, ['Protection +2', 'F']],
      [11, ['Protection +3', 'F']],
      [14, ['Protection from Energy Drain', 'F']],
      [20, ['Protection from Scrying', 'F']],
      [23, ['Regeneration', 'C']],
      [29, ['Scrying', 'H']],
      [32, ['Scrying, Superior', 'H']],
      [39, ['Speed', 'B']],
      [42, ['Spell Storing', 'C']],
      [50, ['Spell Turning', 'F']],
      [69, ['Stealth', 'B']],
      [72, ['Telekinesis', 'C']],
      [74, ['Telepathy', 'C']],
      [76, ['Teleportation', 'C']],
      [78, ['True Seeing', 'D']],
      [88, ['Water Walking', 'B']],
      [99, ['Weakness', 'C']],
      [100, ['Wishes', 'C']],
    ],
  ],
];

// Form of Item, d% (p. 168), one table per column.
const FORMS: Record<FormColumn, Table> = {
  A: [
    [2, 'Bell or Chime'],
    [5, 'Belt or Girdle'],
    [13, 'Boots'],
    [15, 'Bowl'],
    [28, 'Cloak'],
    [31, 'Crystal Ball or Orb'],
    [33, 'Drums'],
    [38, 'Helm'],
    [43, 'Horn'],
    [46, 'Lens'],
    [49, 'Mirror'],
    [67, 'Pendant'],
    [100, 'Ring'],
  ],
  B: [
    [25, 'Boots'],
    [50, 'Pendant'],
    [100, 'Ring'],
  ],
  C: [
    [40, 'Pendant'],
    [100, 'Ring'],
  ],
  D: [
    [17, 'Lens'],
    [21, 'Mirror'],
    [50, 'Pendant'],
    [100, 'Ring'],
  ],
  E: [
    [40, 'Helm'],
    [80, 'Pendant'],
    [100, 'Ring'],
  ],
  F: [
    [7, 'Belt or Girdle'],
    [38, 'Cloak'],
    [50, 'Pendant'],
    [100, 'Ring'],
  ],
  G: [
    [17, 'Bell or Chime'],
    [50, 'Drums'],
    [100, 'Horn'],
  ],
  H: [
    [17, 'Bowl'],
    [67, 'Crystal Ball or Orb'],
    [100, 'Mirror'],
  ],
};

const RARE_ITEMS: Table = [
  [5, 'Bag of Devouring'],
  [20, 'Bag of Holding'],
  [32, 'Boots of Traveling and Leaping'],
  [47, 'Broom of Flying'],
  [57, 'Device of Summoning Elementals'],
  [59, 'Efreeti Bottle'],
  [64, 'Flying Carpet'],
  [81, 'Gauntlets of Ogre Power'],
  [86, 'Girdle of Giant Strength'],
  [88, 'Mirror of Imprisonment'],
  [100, 'Rope of Climbing'],
];
const SUMMONING_DEVICES = [
  'Bowl of Summoning Water Elementals',
  'Brazier of Summoning Fire Elementals',
  'Censer of Summoning Air Elementals',
  'Crucible of Summoning Metal Elementals',
  'Mallet of Summoning Wood Elementals',
  'Marble Plate of Summoning Cold Elementals',
  'Rod of Summoning Lightning Elementals',
  'Stone of Summoning Earth Elementals',
];

// Jewelry descriptions, d% (p. 165).
const JEWELRY_TYPES: Table = [
  [6, 'Anklet'],
  [12, 'Belt'],
  [14, 'Bowl'],
  [21, 'Bracelet'],
  [27, 'Brooch'],
  [32, 'Buckle'],
  [37, 'Chain'],
  [40, 'Choker'],
  [42, 'Circlet'],
  [47, 'Clasp'],
  [51, 'Comb'],
  [52, 'Crown'],
  [55, 'Cup'],
  [62, 'Earring'],
  [65, 'Flagon'],
  [68, 'Goblet'],
  [73, 'Knife'],
  [77, 'Letter Opener'],
  [80, 'Locket'],
  [82, 'Medal'],
  [89, 'Necklace'],
  [90, 'Plate'],
  [95, 'Pin'],
  [96, 'Scepter'],
  [99, 'Statuette'],
  [100, 'Tiara'],
];

const fromList = (list: readonly string[], dice: string): string => list[roll(dice).total - 1] ?? list[list.length - 1]!;

function rollWeapon(): string {
  const weapon = pick(WEAPON_TYPES);
  const table = MISSILE_WEAPONS.has(weapon) ? MISSILE_BONUS : MELEE_BONUS;
  let bonus = pick(table);
  let withAbility = false;
  while (bonus.again) {
    withAbility = true;
    bonus = pick(table); // a second "roll again" is rolled over: one special ability is enough
  }
  const text = bonus.enemy ? `${bonus.text} vs. ${fromList(SPECIAL_ENEMIES, '1d6')}` : bonus.text;
  // A cursed weapon has no special ability (p. 166).
  const ability = withAbility && !bonus.cursed ? `, ${pick(SPECIAL_ABILITIES, '1d20')}` : '';
  return `${weapon} ${text}${ability}`;
}

function rollArmor(): string {
  const type = pick(ARMOR_TYPES);
  const bonus = pick(ARMOR_BONUS);
  if (bonus === 'cursed AC 11') return `${type} (cursed: AC 11, appears to be +1)`;
  if (bonus !== 'cursed') return `${type} ${bonus}`;
  let again = pick(ARMOR_BONUS);
  while (again.startsWith('cursed')) again = pick(ARMOR_BONUS);
  return `${type} -${again.slice(1)} (cursed)`;
}

function rollScroll(): string {
  const scroll = pick(SCROLLS);
  if (scroll.map) return `Map to ${roll('1d4').total} magic items`;
  if (!scroll.spells) return scroll.name;
  const levels = Array.from({ length: scroll.spells }, () => pick(SPELL_LEVELS));
  const many = levels.length > 1;
  return `${scroll.name} (${levels.length} spell${many ? 's' : ''}: level${many ? 's' : ''} ${levels.join(', ')})`;
}

function miscItem(): string {
  const [effect, column] = pick(pick(MISC_SUBTABLES));
  return `Miscellaneous Item: ${pick(FORMS[column])} of ${effect}`;
}

/** The kind of a magic item and which one it is, such as "Weapon: Longsword +1, +2 vs. Undead" (Core Rules pp. 165-169). */
export function rollMagicItem(kind: MagicItemKind): string {
  const category = kind === 'potion' ? 'Potion' : kind === 'scroll' ? 'Scroll' : pick(KIND_TABLES[kind]);
  switch (category) {
    case 'Weapon':
      return `Weapon: ${rollWeapon()}`;
    case 'Armor':
      return `Armor: ${rollArmor()}`;
    case 'Potion':
      return `Potion: ${pick(POTIONS)}`;
    case 'Scroll':
      return `Scroll: ${rollScroll()}`;
    case 'Wand, Staff, or Rod':
      return `${category}: ${pick(WANDS_STAVES_RODS)}`;
    case 'Miscellaneous Item':
      return miscItem();
    default: {
      const rare = pick(RARE_ITEMS);
      return `${category}: ${rare === 'Device of Summoning Elementals' ? fromList(SUMMONING_DEVICES, '1d8') : rare}`;
    }
  }
}

/** What a piece of jewelry is: an anklet, a crown, and so on (Core Rules p. 165). */
export const rollJewelryType = (): string => pick(JEWELRY_TYPES);
