import { gameSuite } from '@dice-jar/e2e-helpers/game';

gameSuite({
  word: 'Crew',
  create: 'Create crew',
  heading: () => 'CREW VITALS',
  recentKey: 'ms.games',
  credit: 'Mothership is by Tuesday Knight Games.',
});
