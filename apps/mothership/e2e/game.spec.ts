import { gameSuite } from '@dice-jar/e2e-helpers/game';
import { recordSuite } from '@dice-jar/e2e-helpers/record';
import { character, ship } from '../test/stored';

gameSuite({
  project: 'demo-mothership',
  site: 'Flatline',
  word: 'Crew',
  create: 'Create crew',
  recentKey: 'ms.games',
  credit: 'Mothership is by Tuesday Knight Games.',
  character,
});

recordSuite({
  project: 'demo-mothership',
  path: 'c',
  collection: 'characters',
  field: 'character',
  noun: 'character',
  stored: character,
  text: { label: 'Personal notes', name: 'notes' },
  counter: { label: 'High Score', name: 'highScore' },
  roll: 'Panic check',
  tabs: ['stats', 'terminal'],
});

recordSuite({
  project: 'demo-mothership',
  path: 's',
  collection: 'ships',
  field: 'ship',
  noun: 'ship',
  stored: ship,
  text: { label: 'Captain', name: 'captain' },
  counter: { label: 'Escape Pods', name: 'escapePods' },
  roll: 'Thrusters 25',
  tabs: ['manifest', 'terminal'],
});
