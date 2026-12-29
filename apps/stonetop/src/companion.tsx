// The animal companion of the Ranger.
import { Check, Counter, Field, Hint } from '@dice-jar/browser';
import { Facts, Picks, type SectionProps } from '@dice-jar/app';
import { moveTakeCount } from '@/lib/moveTakeCount';
import type { AnimalTypeConfig } from '@/model';
import { ANIMAL_COST_OPTIONS, ANIMAL_INSTINCT_OPTIONS, ANIMAL_TYPES, BEAST_OF_LEGEND_ITEMS } from '@/rules/companion';
import { LOYAL_TO_THE_END } from '@/rules/moves/ranger';
import type { Sheet } from './character';
import { Marked, Name } from './custom/Rules';
import { Checks, options, OrOwn } from './fields';
import { editFeatures } from './marks';
import { Move } from './moves';

type Props = SectionProps<Sheet>;

export default function Companion({ record, up, act }: Props) {
  return (
    <>
      <Animal record={record} up={up} />
      <Nature record={record} up={up} act={act} />
      <Name>Beast of Legend</Name>
      <BeastOfLegend record={record} up={up} />
    </>
  );
}

function Animal({ record, up }: Pick<Props, 'record' | 'up'>) {
  const f = record.data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  const type = ANIMAL_TYPES.find((t) => t.id === f.animalType);
  // A new type brings its own numbers.
  const handleType = (id: string) => {
    const next = ANIMAL_TYPES.find((t) => t.id === id)!;
    edit((d) => Object.assign(d, { animalType: id, animalHp: next.hp, animalArmor: next.armor, animalDamage: next.damage }));
  };
  return (
    <>
      <Hint>You are accompanied by a beast, with whom you have bonded deeply and communicate without words. Treat it as a follower.</Hint>
      <Field label="Name" value={f.animalName ?? ''} onChange={(v) => edit((d) => void (d.animalName = v))} />
      <Counter
        label={type ? `HP (max ${type.hp})` : 'HP'}
        value={Number(f.animalHp ?? 0)}
        onChange={(n) => edit((d) => void (d.animalHp = String(n)))}
      />
      <Counter label="Armor" value={Number(f.animalArmor ?? 0)} onChange={(n) => edit((d) => void (d.animalArmor = String(n)))} />
      <Field label="Damage" value={f.animalDamage ?? ''} onChange={(v) => edit((d) => void (d.animalDamage = v))} />
      <Field label="Damage tags" value={f.animalDamageTags ?? ''} onChange={(v) => edit((d) => void (d.animalDamageTags = v))} />
      <Counter
        className="counter--boxes"
        label="Loyalty"
        value={f.animalLoyalty ?? 0}
        max={3}
        onChange={(n) => edit((d) => void (d.animalLoyalty = n))}
      />
      <Name>Type</Name>
      <Picks
        label="Type"
        value={f.animalType ?? ''}
        onChange={handleType}
        options={ANIMAL_TYPES.map((t) => ({ value: t.id, label: t.label, text: `${t.examples}, etc.` }))}
      />
      {type && <Options key={type.id} record={record} up={up} type={type} />}
    </>
  );
}

/** The options of the picked type. Each take of Magnificent Specimen gives 2 more. */
function Options({ record, up, type }: Pick<Props, 'record' | 'up'> & { type: AnimalTypeConfig }) {
  const f = record.data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  const max = type.pickCount + 2 * moveTakeCount(record.data, 'ranger-magnificent-specimen');
  const key = (id: string) => `${type.id}:${id}`;
  const own = f.animalTypeCustom?.[type.id] ?? '';
  const ownOn = !!f.animalTypeCustomChecked?.[type.id];
  const free = type.picks.filter((p) => !p.defaultChecked);
  const picked = free.filter((p) => f.animalTypePicks?.[key(p.id)]).length + Number(ownOn);
  return (
    <>
      <Facts
        rows={[
          { label: 'HP', value: type.hp },
          { label: 'Armor (size)', value: type.armor },
          { label: 'Damage (hand)', value: type.damage },
        ]}
      />
      {type.picks
        .filter((p) => p.defaultChecked)
        .map((p) => (
          <Check key={p.id} selected disabled onChange={() => undefined}>
            <Marked>{p.label}</Marked>
          </Check>
        ))}
      <Hint>Pick {max} more:</Hint>
      <Checks
        label={`Options of the ${type.label.toLowerCase()}`}
        max={max - Number(ownOn)}
        items={free.map((p) => ({ id: key(p.id), label: p.label }))}
        marks={f.animalTypePicks}
        update={(change) => edit((d) => change((d.animalTypePicks ??= {})))}
      />
      <Check
        selected={ownOn}
        disabled={!ownOn && (!own || picked >= max)}
        onChange={(v) => edit((d) => void ((d.animalTypeCustomChecked ??= {})[type.id] = v))}
      >
        Own option
      </Check>
      <Field label="Own option: what it is" value={own} onChange={(v) => edit((d) => void ((d.animalTypeCustom ??= {})[type.id] = v))} />
    </>
  );
}

function Nature({ record, up, act }: Pick<Props, 'record' | 'up' | 'act'>) {
  const f = record.data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  return (
    <>
      <Name>Instinct</Name>
      <OrOwn
        label="Instinct"
        options={options(ANIMAL_INSTINCT_OPTIONS)}
        value={f.animalInstinct}
        own={f.animalInstinctCustom}
        onChange={(v, own) => edit((d) => Object.assign(d, { animalInstinct: v, animalInstinctCustom: own }))}
      />
      <Name>Cost</Name>
      <OrOwn
        label="Cost"
        options={options(ANIMAL_COST_OPTIONS)}
        value={f.animalCost}
        own={f.animalCostCustom}
        onChange={(v, own) => edit((d) => Object.assign(d, { animalCost: v, animalCostCustom: own }))}
      />
      <Move record={record} up={up} act={act} move={LOYAL_TO_THE_END} />
    </>
  );
}

function BeastOfLegend({ record, up }: Pick<Props, 'record' | 'up'>) {
  const edit = editFeatures(up);
  return (
    <>
      <Hint>Each time you take Beast of Legend, pick 1:</Hint>
      <Checks
        label="Beast of Legend"
        items={BEAST_OF_LEGEND_ITEMS}
        marks={record.data.playbookFeatures?.animalBeastOfLegend}
        update={(change) => edit((d) => change((d.animalBeastOfLegend ??= {})))}
      />
    </>
  );
}
