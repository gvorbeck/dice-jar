import type { ReactNode } from 'react';
import { Check, Counter, Field } from '@dice-jar/browser';
import { Picks, Row, type SectionProps } from '@dice-jar/app';
import { FOX_LIFE_OF_CRIME_BACKGROUND } from '@/rules/characterCreation/backgroundOptions';
import { SPECIAL_POSSESSIONS_OPTIONS, type Possession, type PossessionSubItem } from '@/rules/characterCreation/specialPossessionsOptions';
import { levelOf } from '@/rules/level';
import type { Sheet } from './character';
import { Idle, Marked } from './custom/Rules';

type Props = SectionProps<Sheet>;
/** These possessions are followers, so they open the Followers insert. */
const DOGS = ['mastiffs', 'hounds', 'good-dog'];

/** The most that this character can pick, how many are picked, and what the book says about it. */
export function possessionsOf({ data, playbook }: Sheet) {
  const { items = [], pickCount = 2, pickNote } = SPECIAL_POSSESSIONS_OPTIONS[playbook] ?? {};
  const crime = playbook === 'fox' && data.background === FOX_LIFE_OF_CRIME_BACKGROUND;
  const given = (p: Possession) =>
    !!p.isAlwaysSelected || (!!p.alwaysSelectedForBackground && p.alwaysSelectedForBackground === data.background);
  return {
    items: items.map((p) => ({ item: p, given: given(p) })),
    max: crime ? 3 : pickCount,
    note: crime ? '+1 from A Life of Crime' : pickNote,
    picked: items.filter((p) => !given(p) && data.specialPossessions?.[p.id]).length,
  };
}

export function Possessions({ record, up }: Props) {
  const { items, max, picked } = possessionsOf(record);
  return items.map(({ item, given }) => <Item key={item.id} record={record} up={up} item={item} given={given} full={picked >= max} />);
}

/** One possession: its box, and what the player tracks while it is picked. */
function Item({ record, up, item: p, given, full }: Pick<Props, 'record' | 'up'> & { item: Possession; given: boolean; full: boolean }) {
  const { data } = record;
  const { stockKey } = p;
  const marks = data.specialPossessions ?? {};
  const on = given || !!marks[p.id];
  const handlePick = (v: boolean) =>
    up((c) => {
      (c.data.specialPossessions ??= {})[p.id] = v;
      if (v && DOGS.includes(p.id) && !c.data.inserts?.includes('Followers')) (c.data.inserts ??= []).push('Followers');
    });
  const uses = (id: string, name: string, max: number, text = '', off = !on) => (
    <Idle off={off}>
      <Counter
        className="counter--boxes"
        label={`${name}: ${text || 'uses'}`}
        note={text}
        value={data.specialPossessionUses?.[id] ?? 0}
        max={max}
        onChange={(n) => up((c) => void ((c.data.specialPossessionUses ??= {})[id] = n))}
      />
    </Idle>
  );
  const capacity = p.stockCapacity?.(levelOf(record), data) ?? 0;
  return (
    <Row className="possession">
      <Check selected={on} disabled={given || (!on && full)} onChange={handlePick}>
        <Marked>{p.label}</Marked>
      </Check>
      {p.uses !== undefined && uses(p.id, p.name, p.uses, p.usesLabel)}
      {on && p.isCustom && (
        <Field
          label="Custom possession name"
          placeholder="Describe possession…"
          value={data.specialPossessionCustom ?? ''}
          onChange={(v) => up((c) => void (c.data.specialPossessionCustom = v))}
        />
      )}
      {stockKey && (
        <Counter
          className="counter--boxes counter--stock"
          label={`${p.name}: stock`}
          note={p.stockLabel ?? 'Stock:'}
          value={Math.min(data[stockKey] ?? 0, capacity)}
          max={capacity}
          onChange={(n) => up((c) => void (c.data[stockKey] = n))}
        />
      )}
      {p.subItems && <Parts up={up} item={p} parts={p.subItems} marks={marks} on={on} uses={uses} />}
    </Row>
  );
}

type PartsProps = Pick<Props, 'up'> & {
  item: Possession;
  parts: PossessionSubItem[];
  marks: Record<string, boolean>;
  on: boolean;
  uses: (id: string, name: string, max: number, text?: string, off?: boolean) => ReactNode;
};
/** What belongs to a possession: text, boxes, or one of many. */
function Parts({ up, item: p, parts, marks, on, uses }: PartsProps) {
  const rows = parts.map((x, i) => {
    const part = typeof x === 'string' ? { label: x } : x;
    return { ...part, key: `${p.id}-${part.id ?? i}` };
  });
  const full = p.maxSubItems !== undefined && rows.filter((x) => marks[x.key]).length >= p.maxSubItems;
  if (p.selectOneSubItem) {
    const handleOne = (key: string) =>
      up((c) => {
        const next = (c.data.specialPossessions ??= {});
        for (const id of Object.keys(next)) if (id.startsWith(`${p.id}-`)) next[id] = false;
        next[key] = true;
      });
    return (
      <Picks
        label={`${p.name}: pick 1`}
        value={(on && rows.find((x) => marks[x.key])?.key) || ''}
        onChange={handleOne}
        options={rows.map((x) => ({ value: x.key, label: <Marked>{x.label}</Marked>, off: !on && 'Pick the possession first' }))}
      />
    );
  }
  return rows.map(({ key, label, selectable, uses: max, usesLabel }) => (
    <Row key={key} className="part">
      {selectable ? (
        <Check
          selected={on && !!marks[key]}
          disabled={!on || (!marks[key] && full)}
          onChange={(v) => up((c) => void ((c.data.specialPossessions ??= {})[key] = v))}
        >
          <Marked>{label}</Marked>
        </Check>
      ) : (
        <Marked>{label}</Marked>
      )}
      {max !== undefined && uses(key, label.replaceAll('*', ''), max, usesLabel, !on || (!!selectable && !marks[key]))}
    </Row>
  ));
}
