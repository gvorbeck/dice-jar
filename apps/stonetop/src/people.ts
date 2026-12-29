import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useRecords } from '@dice-jar/app';
import { activeFilter, buildFilterGroups, type People } from '@/gm-playbook/sections/SteadingNPCs/npcData';
import type { PlaybookType, SteadingData } from '@/model';

/** Everyone that a relationship can link to: the characters of the game, and the people of the steading. */
export const usePeople = (steading: SteadingData): People => {
  const party = useRecords('c');
  return useMemo(
    () => ({
      steading,
      characters: (party ?? []).map(({ id, data }) => ({
        id,
        name: String(data['name'] ?? ''),
        playbook: data['playbook'] as PlaybookType,
      })),
    }),
    [steading, party],
  );
};

/** Shows only what is linked to one person. The hash holds the person, because each section of the tab reads it. */
export const useLinkFilter = (people: People) => {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const groups = useMemo(() => buildFilterGroups(people), [people]);
  const setFilter = (id: string) => void navigate(id ? `#npcs&${id}` : '#npcs', { replace: true });
  return { groups, filter: activeFilter(groups, hash.split('&')[1] ?? ''), setFilter };
};
