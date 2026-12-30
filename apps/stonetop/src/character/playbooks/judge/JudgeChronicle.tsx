import { PlaybookChecklistSection } from '../shared/PlaybookChecklistSection';
import { JUDGE_CHRONICLE } from '@/rules/extras';
import type { PlaybookSectionProps } from '@/model';

export const JudgeChronicle = ({ data, onSave }: PlaybookSectionProps) => (
  <PlaybookChecklistSection {...JUDGE_CHRONICLE} data={data} onSave={onSave} />
);
