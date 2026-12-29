import { useMemo } from 'react';
import { defineRecord } from '@dice-jar/app';
import { mount } from '@dice-jar/app/draft';
import { useNotes } from './notes';

const character = (id: string, name: string, playbook: string) => ({ id, data: { id, name, playbook, level: 1 } });

const PARTY = [character('x', 'Wynn', 'fox'), character('y', 'Rhosyn', 'judge'), character('z', '', 'ranger')];
const useOthers = () => {
  const notes = useNotes();
  return useMemo(() => ({ lists: { c: PARTY, steading: [{ id: 'g', data: { steading: { prosperity: 1 }, ...notes } }] } }), [notes]);
};

mount(
  [
    defineRecord({
      path: 'c',
      noun: 'Character',
      plural: 'Characters',
      collection: 'characters',
      field: 'character',
      view: () => import('../src/character'),
      card: (c) => ({ title: c.name, lines: [`Level ${c.level}`] }),
    }),
    defineRecord({
      path: 'steading',
      noun: 'Steading',
      plural: 'Steading',
      single: true,
      field: 'steading',
      view: () => import('../src/steading'),
      card: () => ({ title: 'Stonetop', lines: [] }),
    }),
    defineRecord({
      path: 'gm',
      noun: 'GM',
      plural: 'GM',
      single: true,
      view: () => import('../src/gm'),
      card: () => ({ title: 'GM', lines: [] }),
    }),
  ],
  useOthers,
  () => import('../src/panels'),
);
