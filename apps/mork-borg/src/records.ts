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
    card: (c) => ({ title: c.name || 'Unnamed', lines: [c.className || 'Classless', `HP ${c.hp}/${c.hpMax}`], warn: c.hp <= 0 }),
  }),
];
