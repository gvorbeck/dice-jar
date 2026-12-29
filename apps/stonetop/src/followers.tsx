import { Check, EmptyState, Field, NumField } from '@dice-jar/browser';
import { Action, Items, Row, type SectionProps } from '@dice-jar/app';
import { generateId } from '@/lib/id';
import type { FollowerData, FollowerGearItem } from '@/model';
import type { Sheet } from './character';
import { Marked, Name } from './custom/Rules';
import { Gear, Loyalty } from './fields';
import { editFeatures } from './marks';

/** Three small and three large items (◈ and ◈◈). */
const GEAR: FollowerGearItem[] = [1, 1, 1, 2, 2, 2].map((weight) => ({ checked: false, text: '', weight: weight as 1 | 2 }));
type TextKey = 'name' | 'tags' | 'armor' | 'damage' | 'instinct' | 'cost' | 'notes';

export default function Followers({ record, up }: SectionProps<Sheet>) {
  const list = record.data.playbookFeatures?.followers ?? [];
  const edit = editFeatures(up);
  const handleAdd = () => {
    const id = generateId(); // not in the change, which React can run twice
    edit((f) => void (f.followers ??= []).push({ id }));
  };
  return (
    <>
      {!list.length && <EmptyState>No followers yet. Add one below.</EmptyState>}
      <Items
        label="Followers"
        items={list}
        name={(x) => `Follower ${list.indexOf(x) + 1}`}
        update={(change) => edit((f) => void (f.followers = change(f.followers ?? [])))}
      >
        {(x, i) => (
          <Follower
            follower={x}
            save={(change) =>
              edit((f) => {
                const now = x.id ? f.followers?.find((y) => y.id === x.id) : f.followers?.[i]; // an older follower has no ID
                if (now) change(now);
              })
            }
          />
        )}
      </Items>
      <Action onPress={handleAdd}>Add Follower</Action>
    </>
  );
}

const number = (text: string | undefined) => (text ? Number(text) : undefined);

function Follower({ follower: x, save }: { follower: FollowerData; save: (change: (f: FollowerData) => void) => void }) {
  const field = (key: TextKey) => ({ value: x[key] ?? '', onChange: (v: string) => save((f) => void (f[key] = v)) });
  return (
    <Row className="companion">
      <Row className="companion__name">
        <Field {...field('name')} label="Name" placeholder="Name" />
        <Field {...field('tags')} label="Tags" placeholder="Tags" />
      </Row>
      <Row className="companion__flags">
        <Check selected={!!x.exceptional} onChange={(v) => save((f) => void (f.exceptional = v))}>
          <Marked>*exceptional*</Marked>
        </Check>
        <Check selected={!!x.group} onChange={(v) => save((f) => void (f.group = v))}>
          <Marked>*group*</Marked>
        </Check>
      </Row>
      <Row className="tally tally--sm">
        <Row className="tally__pair">
          <NumField label="HP" value={number(x.hp)} onChange={(n) => save((f) => void (f.hp = String(n)))} />
          <NumField label="Max" value={number(x.maxHp)} onChange={(n) => save((f) => void (f.maxHp = String(n)))} />
        </Row>
        <Field {...field('armor')} label="Armor" />
        <Field {...field('damage')} label="Damage" />
      </Row>
      <Field {...field('instinct')} label="Instinct" placeholder="What trouble do they cause…" />
      <Name>Moves</Name>
      <Row className="companion__moves">
        {[0, 1, 2].map((i) => (
          <Field
            key={i}
            label={`Move ${i + 1}`}
            placeholder={`Move ${i + 1}…`}
            value={x.moves?.[i] ?? ''}
            onChange={(v) => save((f) => void (f.moves = [0, 1, 2].map((n) => (n === i ? v : (f.moves?.[n] ?? '')))))}
          />
        ))}
      </Row>
      <Row className="companion__cost">
        <Field {...field('cost')} label="Cost" placeholder="What keeps them following…" />
        <Loyalty value={x.loyalty} onChange={(n) => save((f) => void (f.loyalty = n))} />
      </Row>
      <Name>Gear</Name>
      <Gear
        items={GEAR.map((empty, i) => x.gear?.[i] ?? empty)}
        onChange={(i, next) => save((f) => void (f.gear = GEAR.map((e, n) => ({ ...(f.gear?.[n] ?? e), ...(n === i && next) }))))}
      />
      <Field {...field('notes')} label="Notes" placeholder="Notes…" />
    </Row>
  );
}
