import { gameSuite } from '@dice-jar/e2e-helpers/game';
import { character } from '../test/stored';

gameSuite({
  project: 'demo-mothership',
  site: 'Flatline',
  word: 'Crew',
  create: 'Create crew',
  recentKey: 'ms.games',
  credit: 'Mothership is by Tuesday Knight Games.',
  character,
});
