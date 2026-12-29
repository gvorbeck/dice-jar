import { PlaybookChecklistSection } from '../shared/PlaybookChecklistSection';
import { MARSHAL_WAR_STORIES } from '@/rules/extras';
import type { PlaybookSectionProps } from '@/model';

export const MarshalWarStories = ({ data, onSave }: PlaybookSectionProps) => (
  <PlaybookChecklistSection {...MARSHAL_WAR_STORIES} data={data} onSave={onSave} />
);
