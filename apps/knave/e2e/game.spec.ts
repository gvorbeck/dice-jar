import { gameSuite } from '@dice-jar/e2e-helpers/game';
import { recordSuite } from '@dice-jar/e2e-helpers/record';
import { character } from '../test/stored';

gameSuite({
  project: 'demo-knave',
  site: 'Glyph Quest',
  word: 'Game',
  create: 'Generate game',
  recentKey: 'kn.games',
  credit: 'Knave is by Ben Milton, with art by Peter Mullen.',
  character,
});

recordSuite({
  project: 'demo-knave',
  path: 'c',
  collection: 'characters',
  field: 'character',
  noun: 'character',
  stored: character,
  text: { label: 'Notes', name: 'notes' },
  counter: { label: 'Wounds', name: 'wounds' },
  roll: 'Roll d20',
  tabs: ['abilities', 'notes'],
});
