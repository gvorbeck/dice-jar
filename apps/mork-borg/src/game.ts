import { defineGame, defineRecord } from '@dice-jar/app';

export const game = defineGame({
  app: 'mork-borg',
  site: { name: 'Corpseroll', sep: ' · ' },
  recentKey: 'mb.games',
  idWords: () => import('@/rules/data/tables').then((m) => m.NAMES.flat()),
  records: [
    defineRecord({
      path: 'c',
      noun: 'Character',
      plural: 'Characters',
      collection: 'characters',
      field: 'character',
      view: () => import('./character'),
      card: (c) => ({ title: c.name || 'Unnamed', lines: [c.className || 'Classless', `HP ${c.hp}/${c.hpMax}`], warn: c.hp <= 0 }),
    }),
  ],
  legal: () => import('./custom/Legal'),
});
