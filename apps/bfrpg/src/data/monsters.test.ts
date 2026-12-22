import { describe, it, expect } from 'vitest';
import monsters from './monsters.json';

describe('monsters.json', () => {
  // The bestiary reads each variant as [name, stats]; a lone stats object crashes the game sheet. Some entries have none.
  // The Rust Monster has one unnamed variant (Core Rules p. 139).
  it('gives every variant a name, empty or not, and its stats', () => {
    const bad = monsters.filter(
      (m) => !(m.variants ?? []).every((v) => v.length === 2 && typeof v[0] === 'string' && typeof v[1] === 'object'),
    );
    expect(bad.map((m) => m.name)).toEqual([]);
  });
});

// Read from the stat blocks of the Core Rules; the page is beside each monster.
const BOOK: [string, string, Record<string, string>][] = [
  ['Crocodile', 'Large', { hitDice: '6' }], // p. 75
  ['Crocodile', 'Giant', { hitDice: '15 (+11)', saveAs: 'Fighter: 15' }], // p. 75
  ['Dragon Turtle', '', { damage: '2d8 claw, 10d6 bite or 30d8 breath' }], // p. 85
  ['Doppleganger', '', { movement: "30'" }], // p. 79
  ['Roc', 'Normal', { numAttacks: '2 claws, 1 bite' }], // p. 137
  ['Roc', 'Large', { numAttacks: '2 claws, 1 bite', damage: '1d8 claw, 2d10 bite' }], // p. 137
  ['Roc', 'Giant', { numAttacks: '2 claws, 1 bite' }], // p. 137
  ['Cattle (including Aurochs and Bison)', 'Cattle', { hitDice: '2+2' }], // p. 72
  ['Cattle (including Aurochs and Bison)', 'Aurochs', { saveAs: 'Fighter: 3' }], // p. 72
  ['Centipede, Giant', '', { hitDice: '½* (1d4 hit points)' }], // p. 73
  ['Barkling', '', { hitDice: '½ (1d4 hit points)' }], // p. 64
  ['Rot Grub', '', { ac: '11' }], // p. 138
  ['Cave Locust, Giant', '', { hitDice: '2**', movement: "20' Fly 60' (15')" }], // p. 72
  ['Basilisk', 'Common', { hitDice: '6**' }], // p. 65
  ['Basilisk', 'Greater', { hitDice: '8***', damage: '1d12 + poison bite, petrification gaze' }], // p. 65
  ['Deceiver (Panther-Hydra)', 'Common', { xp: '555' }], // p. 75
  ['Deceiver (Panther-Hydra)', 'Greater', { hitDice: '7**', damage: '1d6 + poison snake bite, 2d6 panther bite' }], // p. 75
  ['Ogre', '', { treasure: 'C + 1d20x100 gp' }], // p. 131
  ['Ghoul (and Ghast)', 'Ghoul', { numAttacks: '2 claws, 1 bite' }], // p. 97
  ['Ghoul (and Ghast)', 'Ghast', { numAttacks: '2 claws, 1 bite' }], // p. 97
  ['Troll (and Trollwife)', 'Troll', { numAttacks: '2 claws, 1 bite' }], // p. 152
  ['Trollkin', 'Infant', { numAttacks: '2 claws, 1 bite', morale: '9 (7)' }], // p. 153
  ['Trollkin', 'Adolescent', { morale: '9 (7)' }], // p. 153
  ['Squid, Giant', 'Male', { numAttacks: '8 tentacles, 1 bite', damage: '1d4 tentacle, 1d10 bite' }], // p. 149
  ['Squid, Giant', 'Female', { numAttacks: '8 tentacles, 1 bite', damage: '1d4 tentacle, 1d12 bite' }], // p. 149
  ['Purple Worm', 'Type 1', { numAttacks: '1 bite, 1 sting', movement: "20' (15') Burrow 20' (15')" }], // p. 135
  ['Purple Worm', 'Type 2', { numAttacks: '1 bite, 1 sting', movement: "20' (15') Burrow 20' (15')", numAppear: '1d2, Wild 1d4' }], // p. 135
  ['Mammoth (and Mastodon)', 'Mammoth', { numAttacks: '2 tusks, 1 trunk grab, 2 tramples' }], // p. 126
  ['Lizard, Giant Monitor', 'Large', { numAttacks: '1 bite', damage: '1d4 + poison bite' }], // p. 122
  ['Lizard, Giant Monitor', 'Huge', { damage: '1d6 + poison bite', numAppear: '1d4, Wild 1d6' }], // p. 122
  ['Lizard, Giant Monitor', 'Giant', { numAttacks: '1 bite', damage: '1d8 + poison bite', numAppear: '1d4, Wild 1d6' }], // p. 122
  ['Shrew, Giant', 'Common', { numAppear: '1d4, Wild 1d8, Lair 1d8' }], // p. 143
  ['Shrew, Giant', 'Venomous', { hitDice: '1*', numAppear: '1d4, Wild 1d8, Lair 1d8' }], // p. 143
];

describe('monster stats', () => {
  it.each(BOOK)('gives %s %s the numbers of the book', (name, variant, stats) => {
    const monster = monsters.find((m) => m.name === name);
    expect(monster?.variants?.find((v) => v[0] === variant)?.[1]).toMatchObject(stats);
  });
});
