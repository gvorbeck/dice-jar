// The Marshal's crew: today MarshalCrew.tsx (712 lines). Its book lists stay as they are; here they come from the old file.
import { Check, Counter, ErrorNote, Field } from '@dice-jar/browser';
import { Facts, Picks, Row, type SectionProps } from '@dice-jar/app';
import { BACKGROUND_FORCED_MOVES, BACKGROUND_GRANTED_CREW_TAGS } from '@/rules/moves';
import { COST_OPTIONS, CREW_DAMAGE_DICE, CREW_HP_BASE, CREW_SIZE, INSTINCT_OPTIONS, INVENTORY_ITEMS, TAG_ITEMS } from './rules/crew';
import type { Sheet } from './character';
import { editFeatures, onIds, toggle } from './marks';
import { Marked, Name, Weight } from './custom/Rules';
import { OrOwn } from './fields';
import { useProsperity } from './prosperity';

const VETERAN = 'marshal-veteran-crew';
const HEROES = 'marshal-heroes-to-the-last';
const ignore = () => {}; // the box is locked

export default function Crew({ record, up }: SectionProps<Sheet>) {
  const { data } = record;
  const f = data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  const prosperity = useProsperity();
  // A move that is no longer picked leaves its checks behind, and a background can give Veteran Crew.
  const has = (move: string, check: string) =>
    (!!data.typeMoves?.[move] || !!BACKGROUND_FORCED_MOVES.marshal?.[data.background ?? '']?.includes(move)) &&
    !!data.typeMoveCheckList?.[move]?.[check];
  const hpMax = CREW_HP_BASE + (has(VETERAN, 'marshal-vc-hp') ? 2 : 0) + (has(HEROES, 'marshal-httl-hp') ? 4 : 0);
  const steps = Number(has(VETERAN, 'marshal-vc-damage')) + Number(has(HEROES, 'marshal-httl-damage'));
  const granted = BACKGROUND_GRANTED_CREW_TAGS.marshal?.[data.background ?? ''];
  const maxTags = has(VETERAN, 'marshal-vc-tags') ? 4 : 2;
  const tags = onIds(f.crewTags).filter((t) => t !== granted && TAG_ITEMS.some((x) => x.id === t));
  const carried = onIds(f.crewInventoryChecked);
  const items = Array.from({ length: 8 }, (_, i) => f.crewCustomItems?.[i] ?? { checked: false, text: '' });
  const people = Array.from({ length: CREW_SIZE }, (_, i) => f.crewIndividuals?.[i] ?? { name: '', tag: '', traits: '' });
  return (
    <>
      <Counter
        showMax
        label="HP"
        value={Number(f.crewHp || CREW_HP_BASE)}
        max={hpMax}
        onChange={(v) => edit((d) => void (d.crewHp = String(v)))}
      />
      <Counter label="Armor" value={Number(f.crewArmor ?? 0)} onChange={(v) => edit((d) => void (d.crewArmor = String(v)))} />
      <Counter
        className="counter--boxes"
        label="Loyalty"
        value={f.crewLoyalty ?? 0}
        max={3}
        onChange={(v) => edit((d) => void (d.crewLoyalty = v))}
      />
      <Facts
        rows={[
          { label: 'Damage', value: CREW_DAMAGE_DICE[steps]! },
          { label: 'Tags you have', value: ['group', granted].filter(Boolean).join(', ') },
        ]}
      />
      <Name>Tags</Name>
      <ErrorNote>{tags.length > maxTags && `${tags.length - maxTags} too many tags selected.`}</ErrorNote>
      {granted && (
        <Check disabled selected onChange={ignore}>
          {granted} (From your background)
        </Check>
      )}
      <Picks
        label={`Pick ${maxTags} more tags`}
        count={maxTags}
        value={tags}
        onChange={(ids) => edit((d) => toggle((d.crewTags ??= {}), ids))}
        options={TAG_ITEMS.filter((t) => t.id !== granted).map((t) => ({ value: t.id, label: t.label }))}
      />
      {[0, 1].map((i) => (
        <Field
          key={i}
          label={`Custom tag ${i + 1}`}
          value={f.crewTagsCustom?.[i] ?? ''}
          onChange={(v) => edit((d) => void (d.crewTagsCustom = [0, 1].map((n) => (n === i ? v : (d.crewTagsCustom?.[n] ?? '')))))}
        />
      ))}
      <Check
        selected={!!data.typeMoveCheckList?.[HEROES]?.['marshal-httl-exceptional']}
        disabled={!data.typeMoves?.[HEROES]}
        onChange={(v) => up((d) => void (((d.data.typeMoveCheckList ??= {})[HEROES] ??= {})['marshal-httl-exceptional'] = v))}
      >
        exceptional (requires Heroes to the Last)
      </Check>
      <Name>Instinct</Name>
      <OrOwn
        label="Instinct"
        options={INSTINCT_OPTIONS}
        value={f.crewInstinct}
        own={f.crewInstinctCustom}
        onChange={(v, own) => edit((d) => Object.assign(d, { crewInstinct: v, crewInstinctCustom: own }))}
      />
      <Name>Cost</Name>
      <OrOwn
        label="Cost"
        options={COST_OPTIONS}
        value={f.crewCost}
        own={f.crewCostCustom}
        onChange={(v, own) => edit((d) => Object.assign(d, { crewCost: v, crewCostCustom: own }))}
      />
      <Name>Inventory</Name>
      <Picks
        label="Inventory"
        count={Infinity}
        value={carried}
        onChange={(ids) => edit((d) => toggle((d.crewInventoryChecked ??= {}), ids))}
        options={INVENTORY_ITEMS.map((x) => ({ value: x.id, label: <Marked>{`${'◈'.repeat(x.weight ?? 1)} ${x.label}`}</Marked> }))}
      />
      {carried.includes('supplies') &&
        people.map((_, i) => (
          <Counter
            key={i}
            label={`Supplies, individual ${i + 1}`}
            value={f.crewSuppliesUses?.[i] ?? 0}
            max={4 + prosperity}
            onChange={(v) => edit((d) => void (d.crewSuppliesUses = people.map((_, n) => (n === i ? v : (d.crewSuppliesUses?.[n] ?? 0)))))}
          />
        ))}
      {items.map((x, i) => {
        const save = (next: typeof x) =>
          edit((d) => void (d.crewCustomItems = items.map((old, n) => (n === i ? next : (d.crewCustomItems?.[n] ?? old)))));
        return (
          <Row key={i}>
            <Check selected={x.checked} onChange={(checked) => save({ ...x, checked })}>
              <Weight of={i < 4 ? 1 : 2}>{`Carry own item ${i + 1}`}</Weight>
            </Check>
            <Field label={`Own item ${i + 1}`} value={x.text} onChange={(text) => save({ text, checked: text.length > 0 })} />
          </Row>
        );
      })}
      <Name>Individuals</Name>
      {people.map((x, i) => {
        const save = (patch: Partial<typeof x>) =>
          edit((d) => void (d.crewIndividuals = people.map((old, n) => ({ ...(d.crewIndividuals?.[n] ?? old), ...(n === i && patch) }))));
        return (
          <Row key={i} className="individual">
            <Field label={`Individual ${i + 1}`} value={x.name} onChange={(name) => save({ name })} />
            <Field label="Tag" value={x.tag} onChange={(tag) => save({ tag })} />
            <Field label="Traits" area value={x.traits} onChange={(traits) => save({ traits })} />
          </Row>
        );
      })}
    </>
  );
}
