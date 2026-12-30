// The animal companion of the Ranger: the sections of its tab.
import type { Section } from '@dice-jar/app';
import { ANIMAL_COST_OPTIONS, ANIMAL_INSTINCT_OPTIONS } from '@/rules/companion';
import type { Sheet } from './character';
import { answer, isOpen, options, PICK_ONE, UNRESOLVED } from './fields';
import { partOf } from './part';

const body = partOf(() => import('./companion-tab'));
const Animal = body('Animal');
const Type = body('Type');
const Loyal = body('Loyal');
const BeastOfLegend = body('BeastOfLegend');
const TAB = { tab: 'Animal Companion' };

export const companionSections: Section<Sheet>[] = [
  { ...TAB, id: 'animal-companion', title: 'Stats', Body: Animal },
  {
    ...TAB,
    ...PICK_ONE,
    id: 'animal-type',
    title: 'Type',
    missing: (c) => isOpen(c.data.playbookFeatures?.animalType) && UNRESOLVED,
    Body: Type,
  },
  answer({
    ...TAB,
    id: 'animal-instinct',
    title: 'Instinct',
    options: options(ANIMAL_INSTINCT_OPTIONS),
    at: 'animalInstinct',
    own: 'animalInstinctCustom',
  }),
  answer({
    ...TAB,
    id: 'animal-cost',
    title: 'Cost',
    options: options(ANIMAL_COST_OPTIONS),
    at: 'animalCost',
    own: 'animalCostCustom',
    loyalty: 'animalLoyalty',
  }),
  { ...TAB, id: 'animal-loyal', title: 'Loyal to the End', Body: Loyal },
  { ...TAB, id: 'animal-legend', title: 'Beast of Legend', Body: BeastOfLegend },
];
