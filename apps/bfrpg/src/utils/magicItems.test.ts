import { describe, it, expect, vi, beforeEach } from 'vitest';
import { roll } from '@dice-jar/dice';
import { rollMagicItem, rollJewelryType } from './magicItems';

vi.mock('@dice-jar/dice', () => ({ roll: vi.fn() }));

// Every roll takes the next number in turn (a roll of 100 stands for the book's 00); a roll after the last one is 100.
const rolls = (...totals: number[]) => {
  const queue = [...totals];
  vi.mocked(roll).mockImplementation((() => ({ total: queue.shift() ?? 100 })) as never);
};
const formulas = () => vi.mocked(roll).mock.calls.map((c) => c[0]);
beforeEach(() => vi.mocked(roll).mockReset());

// Core Rules pp. 165-166: Magic Weapons. The first roll is the Magic Item table (01-25 Weapon), then the weapon type, then the bonus.
describe('magic weapons', () => {
  it('rolls the weapon type, then a melee bonus', () => {
    rolls(1, 66, 40);
    expect(rollMagicItem('any')).toBe('Weapon: Longsword +1');
    rolls(1, 1, 58);
    expect(rollMagicItem('any')).toBe('Weapon: Great Axe +5');
  });

  it.each([
    [2, 'Great Axe'],
    [3, 'Battle Axe'],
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
    [98, 'Spear'],
    [100, 'Spear'],
  ])('a weapon type roll of %i is a %s', (typeRoll, name) => {
    rolls(1, typeRoll, 1);
    expect(rollMagicItem('any')).toBe(`Weapon: ${name} +1`);
  });

  it('uses the missile bonus column for bows, bolts, arrows and bullets', () => {
    rolls(1, 30, 60); // a Longbow: 59-64 is +3 against a melee weapon's 59-75 of +1, +2 against a special enemy
    expect(rollMagicItem('any')).toBe('Weapon: Longbow +3');
    rolls(1, 66, 60);
    expect(rollMagicItem('any')).toMatch(/^Weapon: Longsword \+1, \+2 vs\. /);
  });

  it.each([
    [40, '+1'],
    [41, '+2'],
    [50, '+2'],
    [51, '+3'],
    [56, '+4'],
    [96, '-1 (cursed)'],
    [98, '-1 (cursed)'],
    [99, '-2 (cursed)'],
    [100, '-2 (cursed)'],
  ])('a melee bonus roll of %i is %s', (bonusRoll, bonus) => {
    rolls(1, 66, bonusRoll);
    expect(rollMagicItem('any')).toBe(`Weapon: Longsword ${bonus}`);
  });

  it.each([
    [46, '+1'],
    [47, '+2'],
    [64, '+3'],
    [95, '-1 (cursed)'],
    [99, '-2 (cursed)'],
  ])('a missile bonus roll of %i is %s', (bonusRoll, bonus) => {
    rolls(1, 30, bonusRoll);
    expect(rollMagicItem('any')).toBe(`Weapon: Longbow ${bonus}`);
  });

  it.each([
    [1, 'Dragons'],
    [2, 'Enchanted'],
    [3, 'Lycanthropes'],
    [4, 'Regenerators'],
    [5, 'Spell Users'],
    [6, 'Undead'],
  ])('rolls a special enemy on 1d6: %i is %s', (enemyRoll, enemy) => {
    rolls(1, 66, 59, enemyRoll);
    expect(rollMagicItem('any')).toBe(`Weapon: Longsword +1, +2 vs. ${enemy}`);
    expect(formulas()).toContain('1d6');
    rolls(1, 66, 76, enemyRoll);
    expect(rollMagicItem('any')).toBe(`Weapon: Longsword +1, +3 vs. ${enemy}`);
  });

  it('rolls the bonus again and adds a special ability on 86 to 95', () => {
    rolls(1, 66, 86, 40, 13); // +1, and 13 on 1d20 is Flames on Command
    expect(rollMagicItem('any')).toBe('Weapon: Longsword +1, Flames on Command');
    expect(formulas()).toContain('1d20');
  });

  it.each([
    [1, 'Casts Light on Command'],
    [9, 'Casts Light on Command'],
    [10, 'Charm Person'],
    [11, 'Charm Person'],
    [12, 'Drains Energy'],
    [16, 'Flames on Command'],
    [17, 'Locate Objects'],
    [19, 'Locate Objects'],
    [20, 'Wishes'],
  ])('a special ability roll of %i is %s', (abilityRoll, ability) => {
    rolls(1, 66, 95, 40, abilityRoll);
    expect(rollMagicItem('any')).toBe(`Weapon: Longsword +1, ${ability}`);
  });

  it('ignores the special ability of a cursed weapon', () => {
    rolls(1, 66, 90, 96);
    expect(rollMagicItem('any')).toBe('Weapon: Longsword -1 (cursed)');
    expect(formulas()).not.toContain('1d20');
  });

  it('keeps one special ability when the second bonus roll comes up "roll again" too', () => {
    rolls(1, 66, 90, 90, 40, 12);
    expect(rollMagicItem('any')).toBe('Weapon: Longsword +1, Drains Energy');
  });
});

// Core Rules p. 166: Magic Armor. 26-35 on the Magic Item table, then the type and the bonus.
describe('magic armor', () => {
  it.each([
    [9, 'Leather Armor'],
    [10, 'Chain Mail'],
    [28, 'Chain Mail'],
    [29, 'Plate Mail'],
    [43, 'Plate Mail'],
    [44, 'Shield'],
    [100, 'Shield'],
  ])('an armor type roll of %i is %s', (typeRoll, name) => {
    rolls(26, typeRoll, 1);
    expect(rollMagicItem('any')).toBe(`Armor: ${name} +1`);
  });

  it.each([
    [50, '+1'],
    [51, '+2'],
    [80, '+2'],
    [81, '+3'],
    [90, '+3'],
  ])('an armor bonus roll of %i is %s', (bonusRoll, bonus) => {
    rolls(26, 29, bonusRoll);
    expect(rollMagicItem('any')).toBe(`Armor: Plate Mail ${bonus}`);
  });

  it('rolls again and reverses the bonus for cursed armor (91-95)', () => {
    rolls(26, 29, 91, 85);
    expect(rollMagicItem('any')).toBe('Armor: Plate Mail -3 (cursed)');
  });

  it('gives cursed armor of AC 11, which appears to be +1, on 96 to 100', () => {
    rolls(26, 29, 96);
    expect(rollMagicItem('any')).toBe('Armor: Plate Mail (cursed: AC 11, appears to be +1)');
  });

  it('rolls again when the second roll of cursed armor is cursed too', () => {
    rolls(26, 29, 93, 97, 10);
    expect(rollMagicItem('any')).toBe('Armor: Plate Mail -1 (cursed)');
  });
});

describe('potions (Core Rules p. 167)', () => {
  it.each([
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
  ])('a potion roll of %i is %s', (potionRoll, name) => {
    rolls(36, potionRoll);
    expect(rollMagicItem('any')).toBe(`Potion: ${name}`);
    rolls(potionRoll);
    expect(rollMagicItem('potion')).toBe(`Potion: ${name}`);
  });
});

describe('scrolls (Core Rules pp. 167 and 172)', () => {
  it.each([
    [3, 'Cleric Spell Scroll', 1],
    [6, 'Cleric Spell Scroll', 2],
    [8, 'Cleric Spell Scroll', 3],
    [9, 'Cleric Spell Scroll', 4],
    [15, 'Magic-User Spell Scroll', 1],
    [20, 'Magic-User Spell Scroll', 2],
    [25, 'Magic-User Spell Scroll', 3],
    [29, 'Magic-User Spell Scroll', 4],
    [32, 'Magic-User Spell Scroll', 5],
    [34, 'Magic-User Spell Scroll', 6],
    [35, 'Magic-User Spell Scroll', 7],
  ])('a scroll roll of %i is a %s of %i spell(s), each with a spell level on d%%', (scrollRoll, name, count) => {
    rolls(scrollRoll, ...Array(count).fill(1));
    expect(rollMagicItem('scroll')).toBe(
      `Scroll: ${name} (${count} spell${count === 1 ? '' : 's'}: level${count === 1 ? '' : 's'} ${Array(count).fill(1).join(', ')})`,
    );
  });

  it.each([
    [30, 1],
    [31, 2],
    [55, 2],
    [56, 3],
    [75, 3],
    [76, 4],
    [88, 4],
    [89, 5],
    [97, 5],
    [98, 6],
    [100, 6],
  ])('a spell level roll of %i is level %i', (levelRoll, level) => {
    rolls(3, levelRoll);
    expect(rollMagicItem('scroll')).toBe(`Scroll: Cleric Spell Scroll (1 spell: level ${level})`);
  });

  it.each([
    [40, 'Cursed Scroll'],
    [46, 'Protection from Elementals'],
    [56, 'Protection from Lycanthropes'],
    [61, 'Protection from Magic'],
    [75, 'Protection from Undead'],
    [85, 'Map to Treasure Type A'],
    [89, 'Map to Treasure Type E'],
    [92, 'Map to Treasure Type G'],
  ])('a scroll roll of %i is a %s', (scrollRoll, name) => {
    rolls(scrollRoll);
    expect(rollMagicItem('scroll')).toBe(`Scroll: ${name}`);
  });

  it('rolls 1d4 for the magic items a map leads to', () => {
    rolls(93, 3);
    expect(rollMagicItem('scroll')).toBe('Scroll: Map to 3 magic items');
    expect(formulas()).toContain('1d4');
  });
});

describe('wands, staves and rods (Core Rules p. 167)', () => {
  it.each([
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
  ])('a roll of %i is a %s', (itemRoll, name) => {
    rolls(86, itemRoll);
    expect(rollMagicItem('any')).toBe(`Wand, Staff, or Rod: ${name}`);
  });
});

// Core Rules pp. 167-168. The rolls are: the Magic Item table (91 is a miscellaneous item), the effect subtable, the effect, the form.
// An effect names a column (A to H) of the Form of Item table. A form roll of 100 (the book's 00) is the last row of the column.
const LAST_FORM = { A: 'Ring', B: 'Ring', C: 'Ring', D: 'Ring', E: 'Ring', F: 'Ring', G: 'Horn', H: 'Mirror' } as const;

describe('miscellaneous items (Core Rules p. 167)', () => {
  it.each([
    [1, 'Blasting', 'G'],
    [5, 'Blending', 'F'],
    [13, 'Cold Resistance', 'F'],
    [17, 'Comprehension', 'E'],
    [22, 'Control Animal', 'C'],
    [29, 'Control Human', 'C'],
    [35, 'Control Plant', 'C'],
    [37, 'Courage', 'G'],
    [40, 'Deception', 'F'],
    [52, 'Delusion', 'A'],
    [55, 'Djinni Summoning', 'C'],
    [56, 'Doom', 'G'],
    [67, 'Fire Resistance', 'F'],
    [80, 'Invisibility', 'F'],
    [85, 'Levitation', 'B'],
    [95, 'Mind Reading', 'C'],
    [97, 'Panic', 'G'],
    [100, 'Penetrating Vision', 'D'],
  ] as const)('a roll of %i on Effect Subtable 1 is %s, form column %s', (effectRoll, name, column) => {
    rolls(91, 57, effectRoll, 100);
    expect(rollMagicItem('any')).toBe(`Miscellaneous Item: ${LAST_FORM[column]} of ${name}`);
  });

  it.each([
    [7, 'Protection +1', 'F'],
    [10, 'Protection +2', 'F'],
    [11, 'Protection +3', 'F'],
    [14, 'Protection from Energy Drain', 'F'],
    [20, 'Protection from Scrying', 'F'],
    [23, 'Regeneration', 'C'],
    [29, 'Scrying', 'H'],
    [32, 'Scrying, Superior', 'H'],
    [39, 'Speed', 'B'],
    [42, 'Spell Storing', 'C'],
    [50, 'Spell Turning', 'F'],
    [69, 'Stealth', 'B'],
    [72, 'Telekinesis', 'C'],
    [74, 'Telepathy', 'C'],
    [76, 'Teleportation', 'C'],
    [78, 'True Seeing', 'D'],
    [88, 'Water Walking', 'B'],
    [99, 'Weakness', 'C'],
    [100, 'Wishes', 'C'],
  ] as const)('a roll of %i on Effect Subtable 2 is %s, form column %s', (effectRoll, name, column) => {
    rolls(91, 58, effectRoll, 100);
    expect(rollMagicItem('any')).toBe(`Miscellaneous Item: ${LAST_FORM[column]} of ${name}`);
    rolls(91, 100, effectRoll, 100);
    expect(rollMagicItem('any')).toBe(`Miscellaneous Item: ${LAST_FORM[column]} of ${name}`);
  });

  it('rolls the subtable on 1d100, the effect on 1d100 and the form on 1d100', () => {
    rolls(91, 57, 1, 1);
    rollMagicItem('any');
    expect(formulas()).toEqual(['1d100', '1d100', '1d100', '1d100']);
  });
});

// Form of Item (p. 168): [column, an effect that uses it, the effect's rolls, rows as [upper roll, form]].
describe.each([
  [
    'A',
    'Delusion',
    [57, 52],
    [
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
  ],
  [
    'B',
    'Levitation',
    [57, 85],
    [
      [25, 'Boots'],
      [50, 'Pendant'],
      [100, 'Ring'],
    ],
  ],
  [
    'C',
    'Control Animal',
    [57, 22],
    [
      [40, 'Pendant'],
      [100, 'Ring'],
    ],
  ],
  [
    'D',
    'Penetrating Vision',
    [57, 100],
    [
      [17, 'Lens'],
      [21, 'Mirror'],
      [50, 'Pendant'],
      [100, 'Ring'],
    ],
  ],
  [
    'E',
    'Comprehension',
    [57, 17],
    [
      [40, 'Helm'],
      [80, 'Pendant'],
      [100, 'Ring'],
    ],
  ],
  [
    'F',
    'Blending',
    [57, 5],
    [
      [7, 'Belt or Girdle'],
      [38, 'Cloak'],
      [50, 'Pendant'],
      [100, 'Ring'],
    ],
  ],
  [
    'G',
    'Blasting',
    [57, 1],
    [
      [17, 'Bell or Chime'],
      [50, 'Drums'],
      [100, 'Horn'],
    ],
  ],
  [
    'H',
    'Scrying',
    [100, 29],
    [
      [17, 'Bowl'],
      [67, 'Crystal Ball or Orb'],
      [100, 'Mirror'],
    ],
  ],
] as const)('Form of Item column %s (Core Rules p. 168)', (_column, effect, effectRolls, rows) => {
  it.each(
    rows.flatMap(
      ([upTo, form], i) =>
        [
          [i === 0 ? 1 : rows[i - 1]![0] + 1, form],
          [upTo, form],
        ] as const,
    ),
  )('a form roll of %i is %s', (formRoll, form) => {
    rolls(91, ...effectRolls, formRoll);
    expect(rollMagicItem('any')).toBe(`Miscellaneous Item: ${form} of ${effect}`);
  });
});

describe('rare items (Core Rules p. 169)', () => {
  it.each([
    [5, 'Bag of Devouring'],
    [20, 'Bag of Holding'],
    [32, 'Boots of Traveling and Leaping'],
    [47, 'Broom of Flying'],
    [59, 'Efreeti Bottle'],
    [64, 'Flying Carpet'],
    [81, 'Gauntlets of Ogre Power'],
    [86, 'Girdle of Giant Strength'],
    [88, 'Mirror of Imprisonment'],
    [100, 'Rope of Climbing'],
  ])('a roll of %i is a %s', (itemRoll, name) => {
    rolls(98, itemRoll);
    expect(rollMagicItem('any')).toBe(`Rare Item: ${name}`);
  });

  it.each([
    [1, 'Bowl of Summoning Water Elementals'],
    [2, 'Brazier of Summoning Fire Elementals'],
    [3, 'Censer of Summoning Air Elementals'],
    [4, 'Crucible of Summoning Metal Elementals'],
    [5, 'Mallet of Summoning Wood Elementals'],
    [6, 'Marble Plate of Summoning Cold Elementals'],
    [7, 'Rod of Summoning Lightning Elementals'],
    [8, 'Stone of Summoning Earth Elementals'],
  ])('rolls 1d8 for a Device of Summoning Elementals: %i is a %s', (deviceRoll, name) => {
    rolls(98, 48, deviceRoll);
    expect(rollMagicItem('any')).toBe(`Rare Item: ${name}`);
    expect(formulas()).toContain('1d8');
  });
});

// The Magic Item table (Core Rules p. 166) picks the kind; its other columns give the weapon-or-armor and the "except weapons" kinds.
describe('the kind of item', () => {
  it.each([
    [25, 'Weapon'],
    [26, 'Armor'],
    [36, 'Potion'],
    [56, 'Scroll'],
    [86, 'Wand, Staff, or Rod'],
    [91, 'Miscellaneous Item'],
    [98, 'Rare Item'],
  ])('an "any" item rolled %i is a %s', (kindRoll, kind) => {
    rolls(kindRoll);
    expect(rollMagicItem('any')).toMatch(new RegExp(`^${kind}: `));
  });

  it('gives weapon-or-armor 01-70 a weapon and 71-00 armor', () => {
    rolls(70);
    expect(rollMagicItem('weapon-or-armor')).toMatch(/^Weapon: /);
    rolls(71);
    expect(rollMagicItem('weapon-or-armor')).toMatch(/^Armor: /);
  });

  it('gives "except weapons" 01-12 armor, 13-40 potion, 41-79 scroll, 80-86 wand, 87-96 miscellaneous, 97-00 rare', () => {
    for (const [kindRoll, kind] of [
      [12, 'Armor'],
      [13, 'Potion'],
      [41, 'Scroll'],
      [80, 'Wand, Staff, or Rod'],
      [87, 'Miscellaneous Item'],
      [97, 'Rare Item'],
    ] as const) {
      rolls(kindRoll);
      expect(rollMagicItem('no-weapons')).toMatch(new RegExp(`^${kind}: `));
    }
  });
});

// Core Rules p. 165: the table of jewelry descriptions.
describe('jewelry descriptions', () => {
  it.each([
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
  ])('a roll of %i is a %s', (jewelryRoll, name) => {
    rolls(jewelryRoll);
    expect(rollJewelryType()).toBe(name);
  });
});
