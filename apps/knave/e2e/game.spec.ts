import { gameSuite } from '@dice-jar/e2e-helpers/game';

gameSuite({
  word: 'Game',
  create: 'Generate game',
  heading: (id) => id,
  recentKey: 'kn.games',
  credit: 'Knave is by Ben Milton, with art by Peter Mullen.',
});
