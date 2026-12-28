import { defineGame, defineRecord } from '@dice-jar/app';
import { Legal } from './custom/Legal';

export const game = defineGame({
  app: 'knave',
  site: { name: 'Glyph Quest', sep: ' · ' },
  recentKey: 'kn.games',
  idWords: () => import('@/rules/data/careers').then((m) => m.CAREERS.map((c) => c.name)),
  hero: () => import('./custom/Hero'),
  records: [
    defineRecord({
      path: 'c',
      noun: 'Character',
      plural: 'Characters',
      collection: 'characters',
      field: 'character',
      view: () => import('./character'),
      card: ({ name, careers = '', level = 1, hp = 0, hpMax = 0 }) => ({
        title: name || 'Unnamed',
        lines: hpMax ? [`Level ${level} · ${careers}`, `HP ${hp}/${hpMax}`] : ['Not finished'],
        warn: hpMax > 0 && hp === 0,
      }),
    }),
  ],
  discord: true,
  legal: Legal,
});
