// The parts that a player can add to any character, with the "+" beside the tabs (`custom/AddInsert.tsx`).
import { EmptyState } from '@dice-jar/browser';
import { Action, type Section, type SectionProps } from '@dice-jar/app';
import { INSERTS, THRALL_IMPULSE_OPTIONS } from '@/lib/insertSharedData';
import type { PlaybookFeatures } from '@/model';
import type { Sheet } from './character';
import { answer, isOpen, PICK_ONE, UNRESOLVED } from './fields';
import { part, partOf } from './part';

type Props = SectionProps<Sheet>;
const has = (id: string) => (c: Sheet) => !!c.data.inserts?.includes(id);

const body = partOf(() => import('./insert-tabs'));

/** The tab of an insert: a button that removes it, then its own sections. */
const insert = (id: string, sections: Section<Sheet>[]): Section<Sheet>[] =>
  [{ id, title: id, Body: ({ up }: Props) => <Remove id={id} up={up} /> }, ...sections].map((s) => ({ ...s, tab: id, when: has(id) }));

function Remove({ id, up }: Pick<Props, 'up'> & { id: string }) {
  const handleRemove = () =>
    up((c) => {
      c.data.inserts = (c.data.inserts ?? []).filter((x) => x !== id);
      if (id === 'Followers') delete c.data.playbookFeatures?.followers;
    });
  return (
    <Action
      confirm={`This will remove the ${id} tab from this character sheet.${id === 'Followers' ? ' All followers and their data will be permanently lost.' : ''}`}
      onPress={handleRemove}
    >
      Remove {id}
    </Action>
  );
}

/** Where a character stores the parts of the Revenant and the Ghost. */
export const UNDEAD_KEYS = {
  Revenant: { instinct: 'revenantInstinct', purpose: 'revenantPurpose', names: 'revenantPurposeName', marks: 'revenantConsequences' },
  Ghost: { instinct: 'ghostInstinct', purpose: 'ghostPurpose', names: 'ghostPurposeName', marks: 'ghostConsequences' },
} as const;
export type Undead = keyof typeof UNDEAD_KEYS;

export const features = (c: Sheet): PlaybookFeatures => c.data.playbookFeatures ?? {};
const INSTINCT = { ...PICK_ONE, title: 'Instinct', ask: 'Choose 1, replaces playbook instinct' };

const undead = (kind: Undead): Section<Sheet>[] => {
  const { instinct, purpose } = UNDEAD_KEYS[kind];
  return insert(kind, [
    {
      ...INSTINCT,
      id: `${kind}-instinct`,
      missing: (c) => isOpen(features(c)[instinct]) && UNRESOLVED,
      Body: body(`${kind}Instinct`),
    },
    { id: `${kind}-moves`, title: 'Moves', Body: body(`${kind}Moves`) },
    {
      id: `${kind}-purpose`,
      title: 'Terrible Purpose',
      ...PICK_ONE,
      missing: (c) => isOpen(features(c)[purpose]) && UNRESOLVED,
      Body: body(`${kind}Purpose`),
    },
    { id: `${kind}-consequences`, title: 'Consequences', Body: body(`${kind}Consequences`) },
  ]);
};

const Unknown = () => <EmptyState>This version cannot show the insert. Load the page again.</EmptyState>;

export const insertSections: Section<Sheet>[] = [
  ...undead('Revenant'),
  ...undead('Ghost'),
  ...insert('Thrall', [
    { id: 'Thrall-master', title: 'Your Master', Body: body('ThrallMaster') },
    {
      ...INSTINCT,
      id: 'Thrall-instinct',
      missing: (c) => isOpen(features(c).thrallInstinct) && UNRESOLVED,
      Body: body('ThrallInstinct'),
    },
    answer({
      id: 'Thrall-impulse',
      title: 'Impulse',
      ask: "Choose 1, Ask the GM to choose 1, to represent your master's nature and will",
      options: THRALL_IMPULSE_OPTIONS,
      at: 'thrallImpulse',
      own: 'thrallImpulseCustom',
    }),
    { id: 'Thrall-moves', title: 'Moves', Body: body('ThrallMoves') },
    { id: 'Thrall-marks', title: 'Marks', Body: body('ThrallMarks') },
  ]),
  ...insert('Followers', [{ id: 'Followers-list', title: 'Followers', Body: part(() => import('./followers')) }]),
  { id: 'unknown', title: 'Other inserts', when: (c) => !!c.data.inserts?.some((id) => !INSERTS.includes(id)), Body: Unknown },
];
