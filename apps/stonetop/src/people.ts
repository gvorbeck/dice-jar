import { useMemo } from 'react';
import { useRecords } from '@dice-jar/app';
import type { People } from '@/gm-playbook/sections/SteadingNPCs/npcData';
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
