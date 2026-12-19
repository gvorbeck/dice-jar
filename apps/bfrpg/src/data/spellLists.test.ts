import { describe, it, expect } from 'vitest';
import spells from './magic/spells.json';

const at = (cls: string, level: number) =>
  spells
    .filter((s) => (s.level as Record<string, number | null>)[cls] === level)
    .map((s) => s.name)
    .sort();
const names = (...list: string[]) => list.sort();

// Magic-User spells by level, Core Rules p. 16. Read Magic is known by every Magic-User and is not in the numbered list (p. 8).
const MAGIC_USER = [
  names('Read Magic', 'Charm Person', 'Detect Magic', 'Floating Disc', 'Hold Portal', 'Light*', 'Magic Missile', 'Magic Mouth', 'Protection from Evil*', 'Read Languages', 'Shield', 'Sleep', 'Ventriloquism'), // prettier-ignore
  names('Continual Light*', 'Detect Evil*', 'Detect Invisible', 'Invisibility', 'Knock', 'Levitate', 'Locate Object', 'Mind Reading', 'Mirror Image', 'Phantasmal Force', 'Web', 'Wizard Lock'), // prettier-ignore
  names('Clairvoyance', 'Darkvision', 'Dispel Magic', 'Fireball', 'Fly', 'Haste*', 'Hold Person', "Invisibility 10' Radius", 'Lightning Bolt', "Protection from Evil 10' Radius*", 'Protection from Normal Missiles', 'Water Breathing'), // prettier-ignore
  names('Charm Monster', 'Confusion', 'Dimension Door', 'Growth of Plants*', 'Hallucinatory Terrain', 'Ice Storm', 'Massmorph', 'Polymorph Other', 'Polymorph Self', 'Remove Curse*', 'Wall of Fire', 'Wizard Eye'), // prettier-ignore
  names('Animate Dead', 'Cloudkill', 'Conjure Elemental', 'Feeblemind*', 'Hold Monster', 'Magic Jar', 'Passwall', 'Telekinesis', 'Teleport', 'Wall of Stone'), // prettier-ignore
  names('Anti-Magic Shell', 'Death Spell', 'Disintegrate', 'Flesh to Stone*', 'Geas*', 'Invisible Stalker', 'Lower Water', 'Projected Image', 'Reincarnate', 'Wall of Iron'), // prettier-ignore
];

// Cleric spells by level, Core Rules pp. 15-16.
const CLERIC = [
  names('Cure Light Wounds*', 'Detect Evil*', 'Detect Magic', 'Light*', 'Protection from Evil*', 'Purify Food and Water', 'Remove Fear*', 'Resist Cold'), // prettier-ignore
  names('Bless*', 'Charm Animal', 'Find Traps', 'Hold Person', 'Resist Fire', "Silence 15' Radius", 'Speak with Animals', 'Spiritual Hammer'), // prettier-ignore
  names('Continual Light*', 'Cure Blindness*', 'Cure Disease*', 'Growth of Animals', 'Locate Object', 'Remove Curse*', 'Speak with Dead', 'Striking'), // prettier-ignore
  names('Animate Dead', 'Create Water', 'Cure Serious Wounds*', 'Dispel Magic', 'Neutralize Poison*', "Protection from Evil 10' Radius*", 'Speak with Plants', 'Sticks to Snakes', 'Stone Shape'), // prettier-ignore
  names('Commune', 'Create Food', 'Dispel Evil', 'Insect Plague', 'Quest*', 'Raise Dead*', 'True Seeing', 'Wall of Fire'), // prettier-ignore
  names('Animate Objects', 'Blade Barrier', 'Find the Path', 'Heal*', 'Regenerate', 'Restoration', 'Speak with Monsters', 'Word of Recall'), // prettier-ignore
];

describe.each(MAGIC_USER.map((list, i) => [i + 1, list] as const))('Magic-User spells of level %i (Core Rules p. 16)', (level, list) => {
  it('are the ones in the book', () => {
    expect(at('magic-user', level).map((n) => n.trim())).toEqual(list);
  });
});

// Stone Shape is a Cleric 4 spell too (New Spells Supplement p. 16), so the Cleric's level 4 list holds it.
describe.each(CLERIC.map((list, i) => [i + 1, list] as const))('Cleric spells of level %i (Core Rules pp. 15-16)', (level, list) => {
  it('are the ones in the book', () => {
    expect(at('cleric', level).map((n) => n.trim())).toEqual(list);
  });
});

describe('spells that belong to another class', () => {
  const levelsOf = (name: string) => Object.entries(spells.find((s) => s.name === name)!.level).filter(([, level]) => level !== null);

  it('puts Starlight Blade with Spellcrafters at 5th level only (Spellcrafters Supplement p. 9)', () => {
    expect(levelsOf('Starlight Blade')).toEqual([['spellcrafter', 5]]);
  });

  it('puts Stone Shape with Clerics at 4th and Spellcrafters at 3rd (New Spells Supplement p. 16)', () => {
    expect(Object.fromEntries(levelsOf('Stone Shape'))).toEqual({ cleric: 4, spellcrafter: 3 });
  });

  it('puts Flame Strike with Druids at 5th level (Druid Supplement p. 2), not with Clerics (the Core Rules p. 15 fifth-level Cleric list has none)', () => {
    expect(levelsOf('Flame Strike')).toEqual([['druid', 5]]);
  });
});

// Supplement spell lists by level, with the "(NS)" spells of the New Spells Supplement. A few spells carry a different
// name than the book ("Assume Animal Form" for Take Animal Form, "Tree Sanctuary" for Tree Form, "Weather Summoning" for Summon
// Weather), and saved characters hold spells by name, so the data's names are kept and the book's are aliases. Read Magic is every arcane caster's own (p. 8).
const DRUID = [
  names('Animal Friendship', 'Create Water', 'Cure Light Wounds*', 'Detect Magic', 'Detect Snares and Pits', 'Entangle', 'Faerie Fire', 'Goodberry', 'Light*', 'Pass Without Trace', 'Resist Cold', 'Shillelagh'), // prettier-ignore
  names('Barkskin', 'Charm Animal', 'Find Traps', 'Heat Metal*', 'Obscuring Mists', 'Produce Flame/Cold', 'Resist Fire', 'Restore Health', 'Slow Poison', 'Speak with Animals', 'Tree', 'Warp Wood*'), // prettier-ignore
  names('Assume Animal Form', 'Call Lightning', 'Cure Disease*', 'Hold Animal', 'Neutralize Poison*', 'Plant Growth', 'Protection From Fire', 'Quench', 'Water Breathing'), // prettier-ignore
  names('Call Woodland Beings', "Control Temperature, 10' Radius", 'Cure Serious Wounds*', 'Dispel Magic', 'Insect Plague', 'Lower Water', 'Magic Mirror', 'Protection From Lightning', 'Speak with Plants', 'Summon Animals I', 'Tree Sanctuary'), // prettier-ignore
  names('Blight', 'Commune With Nature', 'Control Winds', 'Dispel Evil', 'Flame Strike', 'Growth of Animals', 'Ring of Lesser Healing*', 'Rock to Mud*', 'Stoneskin', 'Summon Animals II', 'Wall of Fire'), // prettier-ignore
  names('Animate Natural Objects', 'Find the Path', 'Part Water', 'Pass Tree', 'Reincarnate', 'Repel Wood', 'Summon Animals III', 'Weather Summoning', 'Word of Recall'), // prettier-ignore
];

// The data's names stay, so saved characters keep working; the book's names are aliases (Druid Supplement p. 2).
describe.each([
  ['Assume Animal Form', 'Take Animal Form'],
  ['Tree Sanctuary', 'Tree Form'],
  ['Weather Summoning', 'Summon Weather'],
])('Druid spell %s', (name, bookName) => {
  it(`is also called ${bookName} in the book`, () => {
    expect((spells.find((s) => s.name === name) as { aliases?: string[] }).aliases).toEqual([bookName]);
  });
});

describe.each(DRUID.map((list, i) => [i + 1, list] as const))('Druid spells of level %i (Druid Supplement p. 2)', (level, list) => {
  it('are the ones in the book', () => {
    expect(at('druid', level).map((n) => n.trim())).toEqual(list);
  });
});

describe('other supplement spell lists', () => {
  const lists: [string, number, string[], string][] = [
    ['illusionist', 1, names('Audible Glamer', 'Change Self', 'Color Spray', 'Dancing Lights', 'Detect Illusion', 'Detect Invisible', 'Gaze Reflection', 'Light*', 'Magic Mouth', 'Mirror Image', 'Phantasmal Image', 'Read Magic', 'Ventriloquism'), 'Illusionist Supplement p. 2 (the book names Detect Invisible "Detect Invisibility")'], // prettier-ignore
    ['illusionist', 4, names('Advanced Illusion', 'Confusion', 'Dispel Magic', 'Hallucinatory Terrain', 'Hold Person', 'Improved Invisibility', 'Massmorph', 'Phantasmal Killer', 'Rainbow Pattern', "Silence 15' Radius", 'Solid Fog', 'Suggestion'), 'Illusionist Supplement p. 3'], // prettier-ignore
    ['illusionist', 5, names('Cloudkill', 'Dream', 'Feeblemind*', 'Mirage Arcana', 'Mislead', 'Nightmare', 'Programmed Illusion', 'Projected Image', 'Seeming', 'Wizard Eye'), 'Illusionist Supplement p. 3'], // prettier-ignore
    ['necromancer', 1, names('Call Poltergeist', 'Chill', 'Corpse Servant', 'Decay Flesh', 'Detect Magic', 'Light*', 'Locate Corpse', 'Protection from Undead*', 'Read Languages', 'Read Magic', 'Remove Fear*', 'Stench', 'Ventriloquism'), 'Necromancer Supplement p. 2'], // prettier-ignore
    ['necromancer', 3, names('Darkvision', 'Dispel Magic', 'Drainblade', 'Ectoplasm', 'Fossilize', 'Halt Undead', "Protection from Undead 10' Radius*", 'Ray of Exhaustion', 'Speak with Dead', 'Spirit Wrack', 'Summon Spirit', 'Vampiric Touch'), 'Necromancer Supplement p. 2'], // prettier-ignore
    ['necromancer', 6, names('Anti-Magic Shell', 'Control Undead', 'Death Spell', 'Disintegrate', 'Eyebite', 'Projected Image', 'Symbol of Fear', 'Undeath', 'Undeath to Death', 'Wall of Iron'), 'Necromancer Supplement p. 2'], // prettier-ignore
    ['spellcrafter', 1, names('Alarm', 'Break Restrictions', 'Detect Magic', 'Enhance Armor*', 'Enhance Weapon*', 'Hold Portal', 'Light*', 'Magic Missile', 'Protection from Evil*', 'Read Languages', 'Repair*', 'Resist Cold'), 'Spellcrafters Supplement p. 2'], // prettier-ignore
    ['illusionist', 2, names('Alter Self', 'Blur', 'Continual Light*', 'Detect Magic', 'Dispel Illusion', 'Hypnotic Pattern', 'Invisibility', 'Obscurement', 'Phantasmal Force', 'Phantom Trap', 'Read Languages', 'Rope Trick'), 'Illusionist Supplement p. 2'], // prettier-ignore
    ['illusionist', 3, names('Clairvoyance', 'Color Cloud', 'Darkvision', 'Displacement', 'Illusory Script', 'Illusory Wall', "Invisibility 10' Radius", 'Phantom Messenger', 'Phantom Steed', 'Shadow Door', 'Spectral Force', 'Stinking Cloud'), 'Illusionist Supplement p. 2'], // prettier-ignore
    ['illusionist', 6, names('False Vision', 'Invisible Stalker', 'Mass Invisibility', 'Mass Suggestion', 'Maze', 'Permanent Illusion', 'Phase Door', 'Shadow Walk', 'True Seeing', 'Veil'), 'Illusionist Supplement p. 3'], // prettier-ignore
    ['necromancer', 2, names('Boneskin', 'Command Undead', 'Continual Light*', 'Detect Invisible', 'Fireskull Familiar', 'Ghoulish Hands', 'Invisibility', 'Knock', 'Locate Object', 'Maggot Spray', 'Minor Warding', 'Wizard Lock'), 'Necromancer Supplement p. 2'], // prettier-ignore
    ['necromancer', 4, names('Black Tentacles', 'Corpse Feast', 'Cure Disease*', 'Dimension Door', 'Enervation', 'Grave Sanctuary', 'Greater Fear', 'Re-Animation', 'Remove Curse*', 'Rot Flesh', 'Wall of Bones', 'Wizard Eye'), 'Necromancer Supplement p. 2'], // prettier-ignore
    ['necromancer', 5, names('Blight', 'Cloudkill', 'Magic Jar', 'Mask of Life', 'Mummify', 'Passwall', 'Symbol of Pain', 'Wall of Stone', 'Waves of Fatigue', 'Word of Recall'), 'Necromancer Supplement p. 2'], // prettier-ignore
    ['spellcrafter', 2, names('Activate', 'Analyze Magic', 'Familiar', 'Find Traps', 'Heat Metal*', 'Knock', 'Locate Object', 'Minor Warding', 'Resist Fire', 'Retrieve Energy', 'Warp Wood*', 'Wizard Lock'), 'Spellcrafters Supplement p. 2'], // prettier-ignore
    ['spellcrafter', 3, names('Channel Blast', 'Dispel Magic', 'Hardness*', 'Hold Construct', 'Immunity to Normal Weapons', 'Lord of the Rings', 'Overtake Item', "Protection from Evil 10' Radius*", 'Protection from Normal Missiles', 'Serious Repair*', 'Stone Shape', 'Striking'), 'Spellcrafters Supplement p. 2'], // prettier-ignore
    ['spellcrafter', 4, names('Charm Constructs', 'Drainblade', 'Greater Warding', 'Hallucinatory Terrain', 'Magic Mirror', 'Mass Armor Enhancement*', 'Mass Weapon Enhancement*', 'Minor Creation', 'Minor Spell Immunity', 'Neutralize Potion', 'Protection From Lightning', 'Wall of Fire'), 'Spellcrafters Supplement p. 2'], // prettier-ignore
    ['spellcrafter', 5, names('Conjure Elemental', 'Dispel Evil', 'Dream', 'Magic Jar', 'Passwall', 'Private Sanctum', 'Rock to Mud*', 'Secret Chest', 'Starlight Blade', 'Wall of Stone'), 'Spellcrafters Supplement p. 3'], // prettier-ignore
    ['spellcrafter', 6, names('Animate Objects', 'Anti-Magic Shell', 'Blade Barrier', 'Disintegrate', 'Flesh to Stone*', 'Guards and Wards', 'Major Spell Immunity', 'Move Earth', 'Permanency', 'Wall of Iron'), 'Spellcrafters Supplement p. 3'], // prettier-ignore
  ];

  it.each(lists)('%s level %i is the book list (%#)', (cls, level, list) => {
    expect(at(cls, level).map((n) => n.trim())).toEqual(list);
  });
});

// Ranges and durations as the Core Rules print them (spell descriptions, pp. 17-40). Only the spells read from the book are here.
describe.each([
  ['Hold Person', "180'", '2d8 turns'],
  ['Hold Monster', "180'", '2d8 turns'],
  ['Hold Portal', "100'+10'/level", '1 round/level'],
  ['Floating Disc', '0', '5 turns +1/level'],
  ['Flesh to Stone*', "30'/level", 'permanent'],
  ['Clairvoyance', "60'", '12 turns'],
  ['Cloudkill', "100'+10'/level", '6 rounds/level'],
  ['Commune', 'self', '1 round/level'],
  ['Confusion', "280'+10'/ level", '2 rounds+1/level'],
  ['Cure Serious Wounds*', 'touch', 'instantaneous'],
  ['Darkvision', 'touch', '1 hour/level'],
  ['Death Spell', "240'", 'instantaneous'],
  ['Detect Evil*', "60'", '1 round/level'],
  ['Detect Invisible', "60'", '1 turn/level'],
  ['Ice Storm', "300'+30'/level", '1 round'],
  ['Wall of Stone', "15' per level", 'permanent'],
  ['Water Breathing', 'touch', '2 hours/level'],
  ['Ventriloquism', "60'", '1 turn/level'],
  ['Wall of Fire', "180'", '1 round/level (or special)'],
  ['Protection from Evil*', 'touch', '1 turn/level'], // p. 15
  ["Protection from Evil 10' Radius*", 'touch', '1 turn/level'], // p. 32
  ['Assume Animal Form', 'Self', '1 hour/level'], // Druid Supplement p. 3, "Take Animal Form"
  ['Tree Sanctuary', 'Touch', '1 turn/level'], // Druid Supplement p. 7, "Tree Form"
  ['Weather Summoning', '10 miles', '5 turns/level'], // Druid Supplement p. 7, "Summon Weather"
] as const)('spell %s', (name, range, duration) => {
  it(`has range ${range} and lasts ${duration}`, () => {
    expect(spells.find((s) => s.name.trim() === name)).toMatchObject({ range, duration });
  });
});

// Illusionist Supplement, p. 10: [name, range, duration].
describe.each([
  ['Suggestion', "30'", 'up to 1 hour / level'],
  ['Veil', "400' radius", '1 hour / level'],
] as const)('Illusionist spell %s (Illusionist Supplement p. 10)', (name, range, duration) => {
  it(`has range ${range} and lasts ${duration}`, () => {
    expect(spells.find((s) => s.name === name)).toMatchObject({ range, duration });
  });
});

// Sentences as the current Core Rules print them (spell descriptions): [name, sentence, page].
describe.each([
  ['Cloudkill', 'kills outright any living creatures of 3 or fewer hit dice', '18-19'],
  ['Confusion', "within a 30' radius to become unable to think clearly, their actions thus becoming unpredictable", '19'],
  ['Disintegrate', "This spell projects a green laser-like beam of light from the caster's pointing fingertip.", '21'],
  ['Geas*', 'can be ended by a remove curse spell from a caster of a higher level than the caster of the geas, or by a wish', '24'],
  ['Invisible Stalker', 'the invisible stalker (found on page 115)', '26-27'],
  [
    'Passwall',
    'creates a temporary breach or passageway through walls of wood, plaster, or stone; metal walls cannot be affected',
    '30-31',
  ],
  ['Phantasmal Force', "Projecting images of more creatures than the caster's level grants viewers", '31'],
  ['Polymorph Self', 'but do not gain any special, supernatural or spell-like abilities', '31-32'],
  ['Projected Image', 'This illusion looks, sounds, and smells like the caster', '32'],
  ['Sticks to Snakes', 'starting on page 145.)', '37-38'],
  ['Teleport', '<th>04-00</th><th>14-00</th><th>26-00</th>', '38'],
] as const)('spell %s text', (name, sentence, page) => {
  it(`has "${sentence.slice(0, 40)}" (Core Rules p. ${page})`, () => {
    expect(spells.find((s) => s.name === name)?.description).toContain(sentence);
  });
});

// Druid spell texts as the current Druid Supplement prints them: [name, a sentence of the text, page].
describe.each([
  ['Animal Friendship', 'The caster attempts to bind a natural animal into their service as an animal friend.', '3'],
  ['Animate Natural Objects', 'It otherwise behaves exactly like animate objects.', '3'],
  [
    'Assume Animal Form',
    "The caster changes its shape into that of a naturally occurring animal, up to a number of HD equal to the caster's level.",
    '3',
  ],
  ['Call Lightning', 'The caster needs not call a bolt of lightning immediately; other actions, even spellcasting, can be performed.', '3'],
  ['Call Woodland Beings', 'They attack the caster opponents to the best of their ability.', '3'],
  [
    'Commune With Nature',
    'In natural underground settings – caves, caverns, and the like – the radius is limited to 100 feet per caster level.',
    '4',
  ],
  [
    "Control Temperature, 10' Radius",
    'The caster gains the ability to alter the temperature in the surrounding 10-foot radius area by up to 10 degrees Fahrenheit.',
    '4',
  ],
  ['Control Winds', 'The caster alters wind force around them (40 feet per caster level radius cylinder 40 feet high).', '4'],
  [
    'Detect Snares and Pits',
    'The spell can penetrate barriers, but 1 foot of stone, 1 inch of common metal, a thin sheet of lead, or 3 feet of wood or dirt blocks it.',
    '4',
  ],
  [
    'Entangle',
    'This spell causes existing natural growth in a 40- by 40-foot area to become overgrown and difficult to pass through.',
    '4',
  ],
  [
    'Faerie Fire',
    'A pale glow surrounds and outlines all objects including individuals within a 20-foot radius from a point chosen by the caster.',
    '5',
  ],
  [
    'Flame Strike',
    'A flame strike produces a vertical column of divine fire roaring downward (cylinder with 10-foot radius, 30 feet high).',
    '5',
  ],
  ['Part Water', 'The caster gains the ability to manipulate a body of water, parting it to create a pathway.', '5-6'],
  ['Pass Tree', 'The trees must be on the same plane, and must be living trees.', '5-6'],
  ['Plant Growth', "Movement rate is reduced to a maximum of 5'/round, or 10' for Large creatures.", '5-6'],
  ['Produce Flame/Cold', "A ball of fire as bright and hot as a lit torch floats just above the caster's hand.", '6'],
  ['Protection From Fire', 'If the caster touches themself, this spell grants temporary immunity to fire (normal and magic).', '6'],
  ['Rock to Mud*', 'The depth of the mud created cannot exceed 10 feet.', '6'],
  ['Summon Animals I', 'This spell summons 1d8 animals within range.', '7'],
  [
    'Summon Animals II',
    'This spell is exactly like summon animals I, but it summons up to 3d4 animals (4 HD or less), or 1d6 animals (8 HD or less).',
    '7',
  ],
  ['Summon Animals III', '4d6 animals (4 HD or less), 3d4 animals (8 HD or less), or 1d4 animals (12 HD or less)', '7'],
  ['Tree Sanctuary', 'The caster merges their form into a natural tree or similarly large plant.', '7'],
  ['Warp Wood*', 'The caster may warp wood object(s) up to 1 foot on all sides per caster level.', '7'],
  ['Weather Summoning', 'The spell only works while the caster is outdoors, or can see the outdoors.', '7'],
] as const)('Druid spell %s text', (name, sentence, page) => {
  it(`has "${sentence.slice(0, 40)}" (Druid Supplement p. ${page})`, () => {
    expect(spells.find((s) => s.name === name)?.description).toContain(sentence);
  });
});

// The Druid's "(NS)" spells, New Spells Supplement: [name, class levels, range, duration, page].
describe.each([
  ['Goodberry', 'druid 1', 'touch', '1 day/level', 10],
  ['Shillelagh', 'druid 1', 'touch', '1 minute/level', 15],
  ['Barkskin', 'druid 2', 'self', '1 turn/level', 5],
  ['Restore Health', 'druid 2', 'touch', 'instantaneous', 14],
  ['Tree', 'druid 2', 'self', '1 hour/level', 16],
  ['Quench', 'druid 3', "200'", 'instantaneous', 13],
  ['Magic Mirror', 'druid 4', "10'", '1 round/level', 11],
  ['Blight', 'druid 5', 'touch', 'instantaneous', 6],
  ['Ring of Lesser Healing*', 'druid 5', '15 ft. radius', 'instantaneous', 15],
  ['Stoneskin', 'druid 5', 'touch', '1 turn/level', 16],
  ['Repel Wood', 'druid 6', "60'", '1 minute/level', 13],
] as const)('Druid spell %s', (name, level, range, duration, page) => {
  const spell = spells.find((s) => s.name === name);
  it(`is ${level}, range ${range}, duration ${duration} (New Spells Supplement p. ${page})`, () => {
    expect(spell).toMatchObject({ range, duration });
    expect((spell!.level as Record<string, number | null>)[level.split(' ')[0]!]).toBe(Number(level.split(' ')[1]));
    expect(spell!.description.length).toBeGreaterThan(40);
  });
});
