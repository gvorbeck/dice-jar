import { useState } from 'react';
import { Check, Counter, Field } from '@dice-jar/browser';
import { Row, type PickOption, type Section } from '@dice-jar/app';
import type { PlaybookFeatures, RadioOption } from '@/model';
import type { Sheet } from './character';
import { Choices } from './custom/Choices';
import { Marked, Weight } from './custom/Rules';
import { editFeatures } from './marks';

const CUSTOM = '__custom__';

/** The options of a book list, as `Picks` takes them. */
export const options = (list: readonly RadioOption[]): PickOption<string>[] =>
  list.map(({ value, label, description, subtitle }) => ({ value, label, text: description || subtitle || '' }));

/** What a section says while the player has still to pick. */
export const UNRESOLVED = 'This section has unresolved choices — select an option to complete it.';

/** Nothing is picked, or the own answer is still empty. */
export const isOpen = (value: string | undefined, own?: string) => !value || ((value === CUSTOM || value === 'custom') && !own?.trim());

/** One of the book's answers, or an own one. */
export function OrOwn({
  label,
  options,
  value,
  own,
  onChange,
}: {
  label: string;
  options: readonly PickOption<string>[];
  value: string | undefined;
  own: string | undefined;
  onChange: (value: string, own: string) => void;
}) {
  const custom = value === CUSTOM || value === 'custom'; // older characters have the second
  const field = (
    <Field
      label={`Own ${label.toLowerCase()}`}
      area
      placeholder={`Describe your ${label.toLowerCase()}…`}
      value={own ?? ''}
      onChange={(t) => onChange(CUSTOM, t)}
    />
  );
  return (
    <Choices
      label={label}
      value={custom ? CUSTOM : value}
      onChange={(v) => onChange(v, v === CUSTOM ? (own ?? '') : '')}
      options={[...options, { value: CUSTOM, label: <Marked>*Custom…*</Marked>, more: custom && field }]}
    />
  );
}

/** How loyal a follower is. */
export const Loyalty = ({ value = 0, onChange }: { value: number | undefined; onChange: (value: number) => void }) => (
  <Counter className="counter--boxes counter--named" label="Loyalty" value={value} max={3} onChange={onChange} />
);

type Own = { checked: boolean; text: string };
/** The own things of a follower. The first half of the list has a load of ◊ each, and the second half of ◊◊. */
export const Gear = ({ items, onChange }: { items: readonly Own[]; onChange: (index: number, next: Own) => void }) => (
  <Row className="gear">
    {items.map((x, i) => (
      <Row key={i} className="line">
        <Check selected={x.checked} onChange={(checked) => onChange(i, { ...x, checked })}>
          <Weight of={i < items.length / 2 ? 1 : 2} on={x.checked}>{`Carry own item ${i + 1}`}</Weight>
        </Check>
        <Field label={`Own item ${i + 1}`} placeholder="Item…" value={x.text} onChange={(text) => onChange(i, { ...x, text })} />
      </Row>
    ))}
  </Row>
);

/** A section with one thing to pick. It folds to the pick. */
export const PICK_ONE = { ask: 'Choose 1', fold: 'picks' } as const;

type TextKey = { [K in keyof PlaybookFeatures]-?: PlaybookFeatures[K] extends string | undefined ? K : never }[keyof PlaybookFeatures];
/** A section that asks for one of the book's answers, or an own one. `at` and `own` are where the character stores the two. */
export const answer = ({
  options,
  at,
  own,
  loyalty,
  ...section
}: Omit<Section<Sheet>, 'Body' | 'missing'> & {
  options: readonly PickOption<string>[];
  at: TextKey;
  own: TextKey;
  loyalty?: 'crewLoyalty' | 'animalLoyalty';
}): Section<Sheet> => ({
  ...PICK_ONE,
  ...section,
  missing: ({ data: { playbookFeatures: f } }) => isOpen(f?.[at], f?.[own]) && UNRESOLVED,
  Body: ({ record, up }) => {
    const f = record.data.playbookFeatures;
    const edit = editFeatures(up);
    return (
      <>
        {loyalty && <Loyalty value={f?.[loyalty]} onChange={(n) => edit((d) => void (d[loyalty] = n))} />}
        <OrOwn
          label={section.title}
          options={options}
          value={f?.[at]}
          own={f?.[own]}
          onChange={(v, text) => edit((d) => Object.assign(d, { [at]: v, [own]: text }))}
        />
      </>
    );
  },
});

const tagsIn = (text: string) =>
  text
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

/** The text stays as the player types it, until the tags change from elsewhere: another device, or a row that moved. */
export function Tags({ label, value, onChange }: { label: string; value: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState('');
  const same = tagsIn(text).join() === value.join();
  const handleText = (v: string) => {
    setText(v);
    onChange(tagsIn(v));
  };
  return <Field label={label} hint="With commas between them" value={same ? text : value.join(', ')} onChange={handleText} />;
}

/** The name of a thing in a list. An empty one is not saved, because the thing has nothing else to find it by. */
export function NameField({ value, max, onChange }: { value: string; max?: number; onChange: (name: string) => void }) {
  const [empty, setEmpty] = useState(false);
  const handleName = (v: string) => {
    setEmpty(!v.trim());
    if (v.trim()) onChange(v);
  };
  return <Field label="Name" required max={max} value={empty ? '' : value} error={empty && 'Enter a name'} onChange={handleName} />;
}
