import { PlaybookChecklistSection } from '../shared/PlaybookChecklistSection';
import { SEEKER_COLLECTION } from '@/rules/extras';
import type { PlaybookSectionProps } from '@/model';

export const SeekerCollection = ({ data, onSave }: PlaybookSectionProps) => (
  <PlaybookChecklistSection {...SEEKER_COLLECTION} data={data} onSave={onSave} />
);
