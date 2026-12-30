// The Marshal's crew: the sections of its tab.
import type { Section } from '@dice-jar/app';
import { COST_OPTIONS, INSTINCT_OPTIONS } from '@/rules/crew';
import type { Sheet } from './character';
import { answer } from './fields';
import { partOf } from './part';

const body = partOf(() => import('./crew-tab'));
const Numbers = body('Numbers');
const Tags = body('Tags');
const Inventory = body('Inventory');
const Individuals = body('Individuals');
const TAB = { tab: 'Crew' };

export const crewSections: Section<Sheet>[] = [
  { ...TAB, id: 'crew', title: 'Crew', Body: Numbers },
  { ...TAB, id: 'crew-tags', title: 'Tags', Body: Tags },
  answer({ ...TAB, id: 'crew-instinct', title: 'Instinct', options: INSTINCT_OPTIONS, at: 'crewInstinct', own: 'crewInstinctCustom' }),
  answer({
    ...TAB,
    id: 'crew-cost',
    title: 'Cost',
    options: COST_OPTIONS,
    at: 'crewCost',
    own: 'crewCostCustom',
    loyalty: 'crewLoyalty',
  }),
  { ...TAB, id: 'crew-inventory', title: 'Inventory', Body: Inventory },
  { ...TAB, id: 'crew-people', title: 'Individuals', Body: Individuals },
];
