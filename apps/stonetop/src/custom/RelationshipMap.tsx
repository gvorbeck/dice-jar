import { useState } from 'react';
import type { SectionProps } from '@dice-jar/app';
import { activeFilter, buildFilterGroups } from '@/gm-playbook/sections/SteadingNPCs/npcData';
import { RelationshipGraph } from '@/gm-playbook/sections/SteadingNPCs/RelationshipGraph';
import type { SteadingData } from '@/model';
import { usePeople } from '../people';
import { LinkFilter } from '../residents';

/** The graph of today: zoom, pan, drag. The filter shows only the people around one person. */
export default function RelationshipMap({ record }: SectionProps<SteadingData>) {
  const people = usePeople(record);
  const [chosen, setChosen] = useState('');
  const focus = activeFilter(buildFilterGroups(people), chosen);
  return (
    <>
      <LinkFilter people={people} value={focus} onChange={setChosen} />
      <RelationshipGraph game={people} focusId={focus || undefined} />
    </>
  );
}
