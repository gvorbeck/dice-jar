import type { SectionProps } from '@dice-jar/app';
import { RelationshipGraph } from '@/gm-playbook/sections/SteadingNPCs/RelationshipGraph';
import type { SteadingData } from '@/model';
import { useLinkFilter, usePeople } from '../people';

/** Zoom, pan, drag. The filter shows only the people around one person. */
export default function RelationshipMap({ record }: SectionProps<SteadingData>) {
  const people = usePeople(record);
  const { filter } = useLinkFilter(people);
  return <RelationshipGraph game={people} focusId={filter || undefined} />;
}
