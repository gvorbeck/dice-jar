// Runs firestore.rules in the Firestore emulator: `npm run test:rules` (needs Java 25+). The tests are in @dice-jar/e2e-helpers.
import { rulesSuite } from '@dice-jar/e2e-helpers/rules';
import { newCharacter, summary } from '../src/model/character';
import { character } from './stored';

const fresh = newCharacter();
const long = 'x'.repeat(100);

rulesSuite({
  project: 'demo-mork-borg',
  records: [
    {
      collection: 'characters',
      field: 'character',
      stored: character,
      fresh: { ...summary(fresh), character: fresh, createdAt: 1, updatedAt: 1 },
      accepts: [
        { 'character.hp': 3, hp: 3, updatedAt: 2 },
        { 'character.items': [{ name: 'Rope, 30 feet', note: '' }], updatedAt: 3 },
        { 'character.hp': -1, hp: -1 }, // dead (p. 29)
        { name: long, 'character.name': long },
        { 'character.notes': 'x'.repeat(4000) },
        ...['str', 'agi', 'pre', 'tou'].flatMap((a) => [-6, 6].map((n) => ({ [`character.abilities.${a}`]: n }))),
      ],
      rejects: [
        { name: `${long}x` },
        { 'character.name': `${long}x` },
        { 'character.notes': 'x'.repeat(4001) },
        { 'character.classId': 'x'.repeat(41) },
        ...['str', 'agi', 'pre', 'tou'].flatMap((a) => [7, -7, 1.5].map((n) => ({ [`character.abilities.${a}`]: n }))),
        { 'character.abilities': { str: 1, agi: 0, pre: 0, tou: 0, luck: 3 } },
        { hp: -100 },
        { 'character.hp': -100 },
        { 'character.hp': 1000 },
        { 'character.hpMax': -1 },
        { 'character.omens': 100 },
        { 'character.powers': 100 },
        { 'character.silver': -5 },
        { 'character.silver': 10_000_000 },
        { 'character.food': 100 },
        { 'character.food': -1 },
        { 'character.armor': 4 },
        { 'character.armorTier': -1 },
        { 'character.items': Array(61).fill({ name: 'x', note: '' }) },
        { 'character.features': Array(9).fill('x') },
        { 'character.background': Array(9).fill('x') },
      ],
    },
  ],
});
