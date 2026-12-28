import { defineGame, defineRecord } from '@dice-jar/app';
import { Legal } from './custom/Legal';

export const game = defineGame({
  app: 'mork-borg',
  site: { name: 'Corpseroll', sep: ' · ' },
  recentKey: 'mb.games',
  idWords: () => import('@/rules/data/tables').then((m) => m.NAMES.flat().filter((n) => /^[a-z]+$/i.test(n))), // p. 2, without the names that a link cannot hold (Börda)
  hero: () => import('./custom/Hero'),
  records: [
    defineRecord({
      path: 'c',
      noun: 'Character',
      plural: 'Characters',
      collection: 'characters',
      field: 'character',
      view: () => import('./character'),
      card: ({ name, className, hp = 0, hpMax = 0 }) => {
        const state = !hpMax ? 'Not finished' : hp < 0 ? 'Dead' : hp === 0 ? 'Broken' : ''; // Barebones p. 29
        const lines = [className || 'Classless', ...(hpMax ? [`HP ${hp}/${hpMax}`] : []), ...(state ? [state] : [])];
        return { title: name || 'Unnamed', lines, warn: hpMax > 0 && hp <= 0 };
      },
    }),
  ],
  legal: Legal,
});
