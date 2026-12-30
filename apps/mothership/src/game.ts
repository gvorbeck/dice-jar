import { defineGame, defineRecord } from '@dice-jar/app';

export const game = defineGame({
  app: 'mothership',
  site: { name: 'Flatline', sep: ' · ' },
  recentKey: 'ms.games',
  idWords: () => import('@/rules/data/skills').then((m) => m.SKILLS.map((s) => s.name)),
  words: { game: 'Crew', log: 'Crew log' },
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
        lines: [`Stress ${c.stress}`, `Health ${c.health}/${c.healthMax}`],
        warn: c.stress >= 15,
      }),
    }),
    defineRecord({
      path: 's',
      noun: 'Ship',
      plural: 'Ships',
      collection: 'ships',
      field: 'ship',
      view: () => import('./ship'),
      card: (s) => ({ title: s.name || 'Unnamed', lines: [`Megadamage ${s.megadamage}`] }),
    }),
  ],
  legal: () => import('./custom/Legal'),
});
