import { Check, Counter, EmptyState, Field } from '@dice-jar/browser';
import { Action, Items, Row, type SectionProps } from '@dice-jar/app';
import { generateId } from '@/lib/id';
import type { FollowerData, FollowerGearItem } from '@/model';
import { Weight } from './custom/Rules';
import type { Sheet } from './character';
import { editFeatures } from './marks';

/** Three small and three large items (◈ and ◈◈). */
const GEAR: FollowerGearItem[] = [1, 1, 1, 2, 2, 2].map((weight) => ({ checked: false, text: '', weight: weight as 1 | 2 }));
type TextKey = 'name' | 'tags' | 'hp' | 'maxHp' | 'armor' | 'damage' | 'instinct' | 'cost' | 'notes';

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

function Follower({ follower: x, save }: { follower: FollowerData; save: (change: (f: FollowerData) => void) => void }) {
  const set = (key: TextKey) => (v: string) => save((f) => void (f[key] = v));
  return (
    <>
      <Field label="Name" value={x.name ?? ''} onChange={set('name')} />
      <Field label="Tags" value={x.tags ?? ''} onChange={set('tags')} />
      <Check selected={!!x.exceptional} onChange={(v) => save((f) => void (f.exceptional = v))}>
        exceptional
      </Check>
      <Check selected={!!x.group} onChange={(v) => save((f) => void (f.group = v))}>
        group
      </Check>
      <Counter label="HP" value={Number(x.hp ?? 0)} onChange={(n) => save((f) => void (f.hp = String(n)))} />
      <Counter label="Max HP" value={Number(x.maxHp ?? 0)} onChange={(n) => save((f) => void (f.maxHp = String(n)))} />
      <Field label="Armor" value={x.armor ?? ''} onChange={set('armor')} />
      <Field label="Damage" value={x.damage ?? ''} onChange={set('damage')} />
      <Field label="Instinct" value={x.instinct ?? ''} onChange={set('instinct')} placeholder="What trouble do they cause…" />
      {[0, 1, 2].map((i) => (
        <Field
          key={i}
          label={`Move ${i + 1}`}
          value={x.moves?.[i] ?? ''}
          onChange={(v) => save((f) => void (f.moves = [0, 1, 2].map((n) => (n === i ? v : (f.moves?.[n] ?? '')))))}
        />
      ))}
      <Field label="Cost" value={x.cost ?? ''} onChange={set('cost')} placeholder="What keeps them following…" />
      <Counter
        className="counter--boxes"
        label="Loyalty"
        value={x.loyalty ?? 0}
        max={3}
        onChange={(n) => save((f) => void (f.loyalty = n))}
      />
      {GEAR.map((empty, i) => {
        const item = x.gear?.[i] ?? empty;
        const change = (next: Partial<FollowerGearItem>) =>
          save((f) => void (f.gear = GEAR.map((e, n) => ({ ...(f.gear?.[n] ?? e), ...(n === i && next) }))));
        return (
          <Row key={i} className="gear">
            <Check selected={item.checked} onChange={(checked) => change({ checked })}>
              <Weight of={item.weight}>{`Carry gear ${i + 1}`}</Weight>
            </Check>
            <Field label={`Gear ${i + 1}`} value={item.text} onChange={(v) => change({ text: v })} />
          </Row>
        );
      })}
      <Field label="Notes" value={x.notes ?? ''} onChange={set('notes')} area placeholder="Notes…" />
    </>
  );
}
