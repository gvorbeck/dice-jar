// Runs firestore.rules in the Firestore emulator: `npm run test:rules` (needs Java 25+). The tests are in @dice-jar/e2e-helpers.
import { rulesSuite } from '@dice-jar/e2e-helpers/rules';
import { newCharacter, summary } from '../src/model/character';
import { character } from './stored';

const fresh = newCharacter();
const long = 'x'.repeat(100);
const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

rulesSuite({
  project: 'demo-knave',
  records: [
    {
      collection: 'characters',
      field: 'character',
      stored: character,
      fresh: { ...summary(fresh), character: fresh, createdAt: 1, updatedAt: 1 },
      accepts: [
        { 'character.hp': 2, hp: 2, updatedAt: 2 },
        { 'character.items': [{ name: 'rope', slots: 1, armor: false }], updatedAt: 3 },
        { name: long, 'character.name': long },
        { 'character.notes': 'x'.repeat(4000) },
        ...ABILITIES.flatMap((a) => [0, 10].map((n) => ({ [`character.abilities.${a}`]: n }))),
      ],
      rejects: [
        { name: `${long}x` },
        { 'character.name': `${long}x` },
        { careers: 'x'.repeat(201) },
        { 'character.notes': 'x'.repeat(4001) },
        { 'character.description': 'x'.repeat(4001) },
        ...ABILITIES.flatMap((a) => [11, -1, 1.5].map((n) => ({ [`character.abilities.${a}`]: n }))),
        { 'character.abilities': { str: 1, dex: 0, con: 0, int: 0, wis: 0, cha: 0, luck: 3 } },
        { level: 11 },
        { 'character.level': 11 },
        { 'character.level': 0 },
        { 'character.hp': -1 },
        { 'character.hp': 1000 },
        { 'character.wounds': 100 },
        { 'character.xp': 10_000_000 },
        { 'character.coins': -5 },
        { 'character.items': Array(61).fill({ name: 'x', slots: 1, armor: false }) },
        { 'character.careers': ['a', 'b', 'c'] },
      ],
    },
  ],
});
