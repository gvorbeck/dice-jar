import { defineGame } from '@dice-jar/app';
import { Legal } from './custom/Legal';

export const game = defineGame({
  app: 'knave',
  site: { name: 'Glyph Quest', sep: ' · ' },
  recentKey: 'kn.games',
  idWords: () => import('@/rules/data/careers').then((m) => m.CAREERS.map((c) => c.name)),
  hero: () => import('./custom/Hero'),
  records: [], // step 4 of issue 257 brings records.ts here
  legal: Legal,
});
