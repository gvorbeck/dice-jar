import { Field } from '@dice-jar/browser';
import { Picks, type PickOption } from '@dice-jar/app';
import type { RadioOption } from '@/model';
import { Marked } from './custom/Rules';

const CUSTOM = '__custom__';

/** The options of a book list, as `Picks` takes them. */
export const options = (list: readonly RadioOption[]): PickOption<string>[] =>
  list.map(({ value, label, description, subtitle }) => ({ value, label, text: description || subtitle || '' }));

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
  return (
    <>
      <Picks
        label={label}
        value={custom ? CUSTOM : (value ?? '')}
        onChange={(v) => onChange(v, v === CUSTOM ? (own ?? '') : '')}
        options={[...options, { value: CUSTOM, label: 'Custom…' }]}
      />
      {custom && <Field label={`Own ${label.toLowerCase()}`} area value={own ?? ''} onChange={(t) => onChange(CUSTOM, t)} />}
    </>
  );
}

type Marks = Record<string, boolean>;
/** The boxes of a book list. Lists can share one set of marks, so a change touches only the marks of this list. */
export function Checks({
  label,
  items,
  marks = {},
  max = Infinity,
  update,
}: {
  label: string;
  items: readonly { id: string; label: string; off?: string | false }[];
  marks: Marks | undefined;
  max?: number | undefined;
  /** Applies a change to the stored marks. */
  update: (change: (marks: Marks) => void) => void;
}) {
  const handlePick = (ids: string[]) =>
    update((next) => {
      for (const { id } of items) if (!!next[id] !== ids.includes(id)) next[id] = ids.includes(id);
    });
  return (
    <Picks
      label={label}
      count={max}
      value={items.filter((x) => marks[x.id]).map((x) => x.id)}
      onChange={handlePick}
      options={items.map(({ id, label: text, off }) => ({ value: id, label: <Marked>{text}</Marked>, off: off ?? false }))}
    />
  );
}
