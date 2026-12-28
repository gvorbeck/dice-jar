import { gameSuite } from '@dice-jar/e2e-helpers/game';
import { recordSuite } from '@dice-jar/e2e-helpers/record';
import { character } from '../test/stored';

gameSuite({
  project: 'demo-mork-borg',
  site: 'Corpseroll',
  word: 'Game',
  create: 'Generate game',
  recentKey: 'mb.games',
  credit: 'published under the MÖRK BORG Third Party License',
  character,
});

recordSuite({
  project: 'demo-mork-borg',
  path: 'c',
  collection: 'characters',
  field: 'character',
  noun: 'character',
  stored: character,
  text: { label: 'Notes', name: 'notes' },
  counter: { label: 'Days of food', name: 'food' },
  roll: 'Roll d20',
});
