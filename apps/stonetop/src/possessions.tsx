import { Fragment } from 'react';
import { Check, Counter, Field, Hint } from '@dice-jar/browser';
import { Picks, Row, type SectionProps } from '@dice-jar/app';
import { FOX_LIFE_OF_CRIME_BACKGROUND } from '@/rules/characterCreation/backgroundOptions';
import { SPECIAL_POSSESSIONS_OPTIONS, type Possession, type PossessionSubItem } from '@/rules/characterCreation/specialPossessionsOptions';
import { levelOf } from '@/rules/level';
import type { Sheet } from './character';
import { Marked } from './custom/Rules';

type Props = SectionProps<Sheet>;
/** These possessions are followers, so they open the Followers insert. */
const DOGS = ['mastiffs', 'hounds', 'good-dog'];

export function Possessions({ record, up }: Props) {
  const { data, playbook } = record;
  const list = SPECIAL_POSSESSIONS_OPTIONS[playbook];
  if (!list) return null;
  const crime = playbook === 'fox' && data.background === FOX_LIFE_OF_CRIME_BACKGROUND;
  const max = crime ? 3 : (list.pickCount ?? 2);
  const note = crime ? '+1 from A Life of Crime' : list.pickNote;
  const given = (p: Possession) =>
    !!p.isAlwaysSelected || (!!p.alwaysSelectedForBackground && p.alwaysSelectedForBackground === data.background);
  const picked = list.items.filter((p) => !given(p) && data.specialPossessions?.[p.id]).length;
  return (
    <>
      <Hint>
        Choose {max}
        {note && ` (${note})`}
      </Hint>
      {list.items.map((p) => (
        <Item key={p.id} record={record} up={up} item={p} given={given(p)} full={picked >= max} />
      ))}
    </>
  );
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
  const uses = (id: string, label: string, max: number) => (
    <Counter
      className="counter--boxes"
      label={label}
      value={data.specialPossessionUses?.[id] ?? 0}
      max={max}
      onChange={(n) => up((c) => void ((c.data.specialPossessionUses ??= {})[id] = n))}
    />
  );
  const capacity = p.stockCapacity?.(levelOf(record), data) ?? 0;
  return (
    <Row className="possession">
      <Check selected={on} disabled={given || (!on && full)} onChange={handlePick}>
        <Marked>{p.label}</Marked>
      </Check>
      {on && p.uses !== undefined && uses(p.id, `${p.name}: ${p.usesLabel ?? 'uses'}`, p.uses)}
      {on && p.isCustom && (
        <Field
          label="Custom possession name"
          value={data.specialPossessionCustom ?? ''}
          onChange={(v) => up((c) => void (c.data.specialPossessionCustom = v))}
        />
      )}
      {stockKey && (
        <Counter
          className="counter--boxes"
          label={`${p.name}: stock`}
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
  uses: (id: string, label: string, max: number) => React.ReactNode;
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
    <Fragment key={key}>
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
      {max !== undefined && on && (!selectable || marks[key]) && uses(key, `${label.replaceAll('*', '')}: ${usesLabel ?? 'uses'}`, max)}
    </Fragment>
  ));
}
