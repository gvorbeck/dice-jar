import { defineRecord } from '@dice-jar/app';

// Only the drafts read this file: the app must not ship a page that nobody can open.
export const records = [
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
];
