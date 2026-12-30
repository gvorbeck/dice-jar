// Runs firestore.rules in the Firestore emulator: `npm run test:rules` (needs Java 25+). The tests are in @dice-jar/e2e-helpers.
import { rulesSuite } from '@dice-jar/e2e-helpers/rules';
import { newCharacter, summary } from '../src/model/character';
import { newShip, summary as shipSummary } from '../src/model/ship';
import { character, ship } from './stored';

const fresh = newCharacter();
const freshShip = newShip();
const long = 'x'.repeat(100);
const LISTS = ['weapons', 'upgrades', 'craft', 'cargo', 'repairsMinor', 'repairsMajor'];

rulesSuite({
  project: 'demo-mothership',
  records: [
    {
      collection: 'characters',
      field: 'character',
      stored: character,
      fresh: { ...summary(fresh), character: fresh, createdAt: 1, updatedAt: 1 },
      accepts: [
        { 'character.health': 3, health: 3, updatedAt: 2 },
        { 'character.skills': ['Firearms'], updatedAt: 3 },
        { name: long, 'character.name': long },
        { 'character.notes': 'x'.repeat(4000) },
        { 'character.stress': 20, stress: 20, 'character.loadout': -1, 'character.credits': 9_999_999 },
      ],
      rejects: [
        { name: `${long}x` },
        { 'character.name': `${long}x` },
        { 'character.notes': 'x'.repeat(4001) },
        { 'character.conditions': 'x'.repeat(4001) },
        ...['strength', 'speed', 'intellect', 'combat'].flatMap((s) => [100, -1, 1.5].map((n) => ({ [`character.stats.${s}`]: n }))),
        ...['sanity', 'fear', 'body'].map((s) => ({ [`character.saves.${s}`]: 100 })),
        { 'character.stats': { strength: 30, speed: 30, intellect: 30, combat: 30, luck: 3 } },
        { stress: 21 },
        { woundsMax: 10 },
        { 'character.stress': 21 },
        { 'character.health': 1000 },
        { 'character.loadout': 10 },
        { 'character.trinket': -2 },
        { 'character.credits': 10_000_000 },
        { 'character.className': 'pilot' },
        { 'character.pick': 'luck' },
        { 'character.skills': Array(21).fill('Zoology') },
        { 'character.injuries': Array(21).fill('x') },
        { 'character.gear': Array(31).fill('x') },
      ],
    },
    {
      collection: 'ships',
      field: 'ship',
      stored: ship,
      fresh: { ...shipSummary(freshShip), ship: freshShip, createdAt: 1, updatedAt: 1 },
      accepts: [
        { 'ship.megadamage': 3, megadamage: 3, updatedAt: 2 },
        { 'ship.weapons': ['Autocannon', 'Autocannon'], 'ship.mdmgBase': '1d10', updatedAt: 3 },
        { name: long, 'ship.name': long, 'ship.notes': 'x'.repeat(4000), 'ship.cargo': Array(30).fill('x') },
        { 'ship.megadamage': 9, 'ship.hull': 9, 'ship.oxygen': 99_999, 'ship.crewMax': 9999, 'ship.cryopods': 9999 },
        { 'ship.fuelMax': 999, 'ship.jump': 9, 'ship.shipClass': 9, megadamage: 9, jump: 9, shipClass: 9 },
        { 'ship.oxygen': -1 },
      ],
      rejects: [
        { name: `${long}x` },
        { 'ship.name': `${long}x` },
        { 'ship.notes': 'x'.repeat(4001) },
        ...LISTS.map((list) => ({ [`ship.${list}`]: Array(31).fill('x') })),
        { 'ship.mdmgBase': '2d10' },
        { 'ship.luck': 1 },
        { megadamage: 10 },
        { shipClass: 10 },
        { 'ship.megadamage': 10 },
        { 'ship.hull': 10 },
        { 'ship.thrusters': 100 },
        { 'ship.systems': 1.5 },
        { 'ship.fuel': -1 },
        { 'ship.oxygen': -2 },
        { 'ship.crewMax': 10_000 },
      ],
    },
  ],
});
