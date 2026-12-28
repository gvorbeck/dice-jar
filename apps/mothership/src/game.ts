import { defineGame } from '@dice-jar/app';
import { Legal } from './custom/Legal';

export const game = defineGame({
  app: 'mothership',
  site: { name: 'Flatline', sep: ' · ' },
  recentKey: 'ms.games',
  idWords: () => import('@/rules/data/skills').then((m) => m.SKILLS.map((s) => s.name)),
  words: { game: 'Crew', newGame: 'Create crew', log: 'Crew log' },
  hero: () => import('./custom/Hero'),
  records: [], // step 4 of issue 257 brings records.ts here
  legal: Legal,
});
