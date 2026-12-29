import { useMemo } from 'react';
import { mount } from '@dice-jar/app/draft';
import { game } from '../src/game';
import { useNotes } from './notes';

const character = (id: string, name: string, playbook: string) => ({ id, data: { id, name, playbook, level: 1 } });

const PARTY = [character('x', 'Wynn', 'fox'), character('y', 'Rhosyn', 'judge'), character('z', '', 'ranger')];
const useOthers = () => {
  const notes = useNotes();
  return useMemo(() => ({ lists: { c: PARTY }, doc: { steading: { prosperity: 1 }, ...notes } }), [notes]);
};

mount(game.records, useOthers, () => import('../src/panels'));
