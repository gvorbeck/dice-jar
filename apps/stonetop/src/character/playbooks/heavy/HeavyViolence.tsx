import { PlaybookChecklistSection } from '../shared/PlaybookChecklistSection';
import { HEAVY_VIOLENCE } from '@/rules/extras';
import type { PlaybookSectionProps } from '@/model';

export const HeavyViolence = ({ data, onSave }: PlaybookSectionProps) => (
  <PlaybookChecklistSection {...HEAVY_VIOLENCE} data={data} onSave={onSave} />
);
