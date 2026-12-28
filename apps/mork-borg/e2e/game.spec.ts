import { gameSuite } from '@dice-jar/e2e-helpers/game';

gameSuite({
  word: 'Game',
  create: 'Generate game',
  heading: (id) => `Game ${id}`,
  recentKey: 'mb.games',
  credit: 'published under the MÖRK BORG Third Party License',
});
