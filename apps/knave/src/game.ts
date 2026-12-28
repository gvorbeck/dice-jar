import { defineGame, defineRecord } from '@dice-jar/app';

export const game = defineGame({
  app: 'knave',
  site: { name: 'Glyph Quest', sep: ' · ' },
  recentKey: 'kn.games',
  idWords: () => import('@/rules/data/careers').then((m) => m.CAREERS.map((c) => c.name.replace(' ', '-'))),
  records: [
    defineRecord({
      path: 'c',
      noun: 'Character',
      plural: 'Characters',
      collection: 'characters',
      field: 'character',
      view: () => import('./character'),
      card: (c) => ({
        title: c.name || 'Unnamed',
        lines: c.hpMax ? [`level ${c.level} · ${c.careers}`, `HP ${c.hp}/${c.hpMax}`] : ['not finished'],
        warn: c.hpMax > 0 && c.hp === 0,
      }),
    }),
  ],
  legal: () => import('./custom/Legal'),
});
