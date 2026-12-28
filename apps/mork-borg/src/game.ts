import { defineGame } from '@dice-jar/app';
import { Legal } from './custom/Legal';

export const game = defineGame({
  app: 'mork-borg',
  site: { name: 'Corpseroll', sep: ' · ' },
  recentKey: 'mb.games',
  idWords: () => import('@/rules/data/tables').then((m) => m.NAMES.flat()),
  records: [], // step 4 of issue 257 brings records.ts here
  legal: Legal,
});
