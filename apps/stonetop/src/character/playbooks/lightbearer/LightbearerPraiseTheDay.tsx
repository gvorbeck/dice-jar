import { PlaybookChecklistSection } from '../shared/PlaybookChecklistSection';
import { LIGHTBEARER_PRAISE_THE_DAY } from '@/rules/extras';
import type { PlaybookSectionProps } from '@/model';

export const LightbearerPraiseTheDay = ({ data, onSave }: PlaybookSectionProps) => (
  <PlaybookChecklistSection {...LIGHTBEARER_PRAISE_THE_DAY} data={data} onSave={onSave} />
);
