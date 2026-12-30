import type { SectionProps } from '@dice-jar/app';
import type { Sheet } from './character';
import { SubTabs } from './custom/SubTabs';
import { part } from './part';

const Minor = part(() => import('./minor-arcana'));
const Major = part(() => import('./major-arcana'));

export default function Arcana({ record, field, up, act }: SectionProps<Sheet>) {
  const { arcanaMinor = [], arcanaMajor = [], customArcana = [] } = record.data;
  const own = (tab: 'minor' | 'major') => customArcana.filter((a) => a.tab === tab).length;
  return (
    <SubTabs
      section="arcana"
      label="Arcana"
      tabs={[
        {
          id: 'minor',
          label: 'Minor Arcana',
          count: arcanaMinor.length + own('minor'),
          body: <Minor record={record} field={field} up={up} act={act} />,
        },
        {
          id: 'major',
          label: 'Major Arcana',
          count: arcanaMajor.length + own('major'),
          body: <Major record={record} field={field} up={up} act={act} />,
        },
      ]}
    />
  );
}
