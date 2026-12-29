import { PlaybookChecklistSection } from '../shared/PlaybookChecklistSection';
import { JUDGE_LAWKEEPER } from '@/rules/extras';
import type { PlaybookSectionProps } from '@/model';

export const JudgeLawkeeper = ({ data, onSave }: PlaybookSectionProps) => (
  <PlaybookChecklistSection {...JUDGE_LAWKEEPER} data={data} onSave={onSave} />
);
