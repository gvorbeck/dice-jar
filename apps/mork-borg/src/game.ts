import { defineGame } from '@dice-jar/app';
import { Legal } from './custom/Legal';

export const game = defineGame({
  app: 'mork-borg',
  site: { name: 'Corpseroll', sep: ' · ' },
  recentKey: 'mb.games',
  idWords: () => import('@/rules/data/tables').then((m) => m.NAMES.flat().filter((n) => /^[a-z]+$/i.test(n))), // p. 2, without the names that a link cannot hold (Börda),
  hero: () => import('./custom/Hero'),
  records: [], // step 4 of issue 257 brings records.ts here
  legal: Legal,
});
