// The animal companion of the Ranger: the sections of its tab.
import { Check, Field, Hint, NumField } from '@dice-jar/browser';
import { Row, type Section, type SectionProps } from '@dice-jar/app';
import { moveTakeCount } from '@/lib/moveTakeCount';
import type { AnimalTypeConfig } from '@/model';
import { ANIMAL_COST_OPTIONS, ANIMAL_INSTINCT_OPTIONS, ANIMAL_TYPES, BEAST_OF_LEGEND_ITEMS } from '@/rules/companion';
import { LOYAL_TO_THE_END } from '@/rules/moves/ranger';
import type { Sheet } from './character';
import { Checks } from './custom/Checks';
import { Choices } from './custom/Choices';
import { Idle, Marked, Said } from './custom/Rules';
import { answer, isOpen, options, PICK_ONE, UNRESOLVED } from './fields';
import { editFeatures } from './marks';
import { Move } from './moves';

type Props = SectionProps<Sheet>;
const TAB = { tab: 'Animal Companion' };

function Animal({ record, up }: Props) {
  const f = record.data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  const type = ANIMAL_TYPES.find((t) => t.id === f.animalType);
  return (
    <>
      <Hint>You are accompanied by a beast, with whom you have bonded deeply and communicate without words. Treat it as a follower.</Hint>
      <Row className="tally">
        <NumField
          label="HP"
          hint={`Max [${type?.hp ?? ' '}]`}
          value={f.animalHp ? Number(f.animalHp) : undefined}
          onChange={(n) => edit((d) => void (d.animalHp = String(n)))}
        />
        <NumField
          label="Armor"
          hint="See Type"
          value={f.animalArmor ? Number(f.animalArmor) : undefined}
          onChange={(n) => edit((d) => void (d.animalArmor = String(n)))}
        />
        <Field
          label="Damage"
          hint="See Type"
          placeholder="—"
          value={f.animalDamage ?? ''}
          onChange={(v) => edit((d) => void (d.animalDamage = v))}
        />
        <Row className="tally__more">
          <Field label="Name" placeholder="…" value={f.animalName ?? ''} onChange={(v) => edit((d) => void (d.animalName = v))} />
          <Field
            label="Damage tags"
            placeholder="…"
            value={f.animalDamageTags ?? ''}
            onChange={(v) => edit((d) => void (d.animalDamageTags = v))}
          />
        </Row>
      </Row>
    </>
  );
}

function Type({ record, up }: Props) {
  // A new type brings its own numbers.
  const handleType = (id: string) => {
    const { hp, armor, damage } = ANIMAL_TYPES.find((t) => t.id === id)!;
    editFeatures(up)((d) => Object.assign(d, { animalType: id, animalHp: hp, animalArmor: armor, animalDamage: damage }));
  };
  return (
    <Choices
      label="Type"
      value={record.data.playbookFeatures?.animalType}
      onChange={handleType}
      options={ANIMAL_TYPES.map((t) => ({
        value: t.id,
        label: t.label,
        text: `${t.examples}, etc.`,
        more: <Options record={record} up={up} type={t} />,
      }))}
    />
  );
}

/** The options of a type. They wait until the player picks the type. Each take of Magnificent Specimen gives 2 more. */
function Options({ record, up, type }: Pick<Props, 'record' | 'up'> & { type: AnimalTypeConfig }) {
  const f = record.data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  const max = type.pickCount + 2 * moveTakeCount(record.data, 'ranger-magnificent-specimen');
  const key = (id: string) => `${type.id}:${id}`;
  const own = f.animalTypeCustom?.[type.id] ?? '';
  const ownOn = !!f.animalTypeCustomChecked?.[type.id];
  const picked = type.picks.filter((p) => !p.defaultChecked && f.animalTypePicks?.[key(p.id)]).length + Number(ownOn);
  return (
    <Idle off={f.animalType !== type.id}>
      <Hint>
        <Marked>{`**HP** ${type.hp} **Armor** ${type.armor} (size) **Damage** ${type.damage} *(hand)*`}</Marked>
      </Hint>
      <Hint>Pick {max} more:</Hint>
      <Checks
        label={`Options of the ${type.label.toLowerCase()}`}
        max={max - Number(ownOn)}
        items={type.picks.map((p) => ({ id: key(p.id), label: p.label, given: p.defaultChecked }))}
        marks={f.animalTypePicks}
        update={(change) => edit((d) => change((d.animalTypePicks ??= {})))}
      />
      <Row className="own-pick">
        <Check
          selected={ownOn}
          disabled={!ownOn && (!own || picked >= max)}
          onChange={(v) => edit((d) => void ((d.animalTypeCustomChecked ??= {})[type.id] = v))}
        >
          <Said>Own option</Said>
        </Check>
        <Field
          label="Own option: what it is"
          placeholder="Custom pick…"
          value={own}
          onChange={(v) => edit((d) => void ((d.animalTypeCustom ??= {})[type.id] = v))}
        />
      </Row>
    </Idle>
  );
}

const Loyal = ({ record, up, act }: Props) => <Move record={record} up={up} act={act} move={LOYAL_TO_THE_END} />;

const BeastOfLegend = ({ record, up }: Props) => (
  <>
    <Hint>Each time you take Beast of Legend, pick 1:</Hint>
    <Checks
      label="Beast of Legend"
      items={BEAST_OF_LEGEND_ITEMS}
      marks={record.data.playbookFeatures?.animalBeastOfLegend}
      update={(change) => editFeatures(up)((d) => change((d.animalBeastOfLegend ??= {})))}
    />
  </>
);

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
  { ...TAB, id: 'animal-loyal', title: LOYAL_TO_THE_END.name, Body: Loyal },
  { ...TAB, id: 'animal-legend', title: 'Beast of Legend', Body: BeastOfLegend },
];
