import { gameSuite } from '@dice-jar/e2e-helpers/game';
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
