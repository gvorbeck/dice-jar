import { gameSuite } from '@dice-jar/e2e-helpers/game';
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
