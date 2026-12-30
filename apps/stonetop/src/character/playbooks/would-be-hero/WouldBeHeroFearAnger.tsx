import { PlaybookChecklistSection } from '../shared/PlaybookChecklistSection';
import { WOULD_BE_HERO_FEAR_ANGER } from '@/rules/extras';
import type { PlaybookSectionProps } from '@/model';

export const WouldBeHeroFearAnger = ({ data, onSave }: PlaybookSectionProps) => (
  <PlaybookChecklistSection {...WOULD_BE_HERO_FEAR_ANGER} data={data} onSave={onSave} />
);
