import { PlaybookChecklistSection } from '../shared/PlaybookChecklistSection';
import { RANGER_SOMETHING_WICKED } from '@/rules/extras';
import type { PlaybookSectionProps } from '@/model';

export const RangerSomethingWicked = ({ data, onSave }: PlaybookSectionProps) => (
  <PlaybookChecklistSection {...RANGER_SOMETHING_WICKED} data={data} onSave={onSave} />
);
