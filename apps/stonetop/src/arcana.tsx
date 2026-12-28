// What the minor and the major arcana have in common.
import { useState } from 'react';
import { Check, Counter, Field, Hint, NumField, Select } from '@dice-jar/browser';
import { Action, Facts, Form, Items, Row, type SectionProps } from '@dice-jar/app';
import { CUSTOM_TRACK_MAX } from '@/lib/constants';
import { generateId } from '@/lib/id';
import type { ArcanaFollower, CustomArcanum, CustomArcanumPart } from '@/model';
import type { Sheet } from './character';
import { Book, Marked, Name } from './custom/Rules';
import { Checks } from './fields';
import { editPart } from './marks';

type Props = SectionProps<Sheet>;
type Marks = Record<string, boolean>;

/** The weight and the tags, under the name. */
export const Tagged = ({ weight = 0, tags }: { weight?: number | undefined; tags: string | undefined }) => {
  // Some book tags already start with the weight.
  const text = [weight > 0 && '◊'.repeat(weight), weight ? tags?.replace(/^(?:◊\s*,?\s*)+/, '') : tags].filter(Boolean).join(' ');
  return text && <Hint>{text}</Hint>;
};

/** Boxes in a row that count up. */
export const Track = ({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (n: number) => void }) => (
  <Counter className="counter--boxes" label={label} value={value} max={max} onChange={onChange} />
);

/** Adds one arcanum of the book. The list shows only the ones that the character does not have. */
export function AddArcanum<T extends { id: string; name: string }>({
  noun,
  all,
  owned,
  onAdd,
}: {
  noun: string;
  all: readonly T[];
  owned: readonly { id: string }[];
  onAdd: (item: T) => void;
}) {
  const [picked, setPicked] = useState('');
  const free = all.filter((x) => !owned.some((o) => o.id === x.id));
  const item = free.find((x) => x.id === picked);
  if (!free.length) return <Hint>{`All ${noun} are on the sheet.`}</Hint>;
  return (
    <Form action="Add" off={!item && 'Choose one'} onSubmit={() => item && onAdd(item)}>
      <Select
        visible
        label={`Add one of the ${noun}`}
        placeholder="Choose…"
        value={item?.id ?? ''}
        onChange={setPicked}
        options={free.map((x) => ({ value: x.id, label: x.name }))}
      />
    </Form>
  );
}

/** "**Tags:** 1 = …" is "Tags". */
const leadOf = (label: string) => /^\*\*(.+?):?\*\*/.exec(label)?.[1] ?? 'Aspect';

/** The follower that an arcanum brings. */
export function ArcanumFollower({
  follower: f,
  why,
  hp,
  onHp,
  loyalty,
  onLoyalty,
  dice = {},
  onDie,
  marks,
  update,
}: {
  follower: ArcanaFollower;
  /** A reason that the character does not have it yet. */
  why?: string | false | undefined;
  hp: readonly number[] | undefined;
  onHp: (index: number, value: number) => void;
  loyalty: number | undefined;
  onLoyalty: (value: number) => void;
  dice?: Record<string, string> | undefined;
  /** Only for a follower with aspects. */
  onDie?: (id: string, value: string) => void;
  marks?: Marks | undefined;
  update?: (change: (marks: Marks) => void) => void;
}) {
  const { aspects } = f;
  const count = f.hpCount ?? 1;
  const book = [
    { label: 'Armor', value: f.armor ?? '' },
    { label: 'Damage', value: f.damage ?? '' },
    { label: 'Instinct', value: f.instinct },
    { label: 'Cost', value: f.cost ?? '' },
  ].filter((x) => x.value !== '');
  return (
    <Row className="follower">
      <Name>{f.name}</Name>
      <Tagged tags={f.tags} />
      {why && <Hint>{why}</Hint>}
      <Facts rows={book} />
      <Book>{(f.qualities ?? []).map((q) => `- ${q}`).join('\n')}</Book>
      {!why &&
        f.hp !== undefined &&
        Array.from({ length: count }, (_, i) => (
          <Counter
            key={i}
            showMax
            label={count > 1 ? `HP ${i + 1} of ${f.name}` : `HP of ${f.name}`}
            value={hp?.[i] ?? f.hp!}
            max={f.hp!}
            onChange={(n) => onHp(i, n)}
          />
        ))}
      {!why && f.loyalty !== undefined && (
        <Track label={`Loyalty of ${f.name}`} value={loyalty ?? 0} max={f.loyalty} onChange={onLoyalty} />
      )}
      {aspects && (
        <>
          <Book>{aspects.intro ?? ''}</Book>
          {aspects.rows.map(({ id, label, options }) => (
            <Row key={id}>
              <Marked>{label}</Marked>
              <Select
                visible
                label={`${leadOf(label)} die`}
                disabled={!!why}
                value={dice[id] || '-'}
                onChange={(v) => onDie?.(id, v === '-' ? '' : v)}
                options={['-', ...Array.from({ length: aspects.max - aspects.min + 1 }, (_, i) => String(aspects.min + i))].map((v) => ({
                  value: v,
                  label: v === '-' ? 'Not rolled' : v,
                }))}
              />
              {options && update && (
                <Checks label={leadOf(label)} items={options.map((o) => ({ ...o, off: why ?? false }))} marks={marks} update={update} />
              )}
            </Row>
          ))}
          <Book>{aspects.footer ?? ''}</Book>
        </>
      )}
    </Row>
  );
}

// ---- Arcana that a player writes
type Kind = CustomArcanumPart['kind'];
const KINDS: Record<Kind, string> = { text: 'Text box', list: 'Checkbox list', track: 'Checkbox track' };

export function CustomArcana({ record, up, tab }: Pick<Props, 'record' | 'up'> & { tab: CustomArcanum['tab'] }) {
  const mine = (list: CustomArcanum[] = []) => list.filter((a) => a.tab === tab);
  const [writing, setWriting] = useState(false);
  const handleCreate = (arcanum: CustomArcanum) => {
    up((c) => void (c.data.customArcana ??= []).push(arcanum));
    setWriting(false);
  };
  return (
    <>
      <Items
        label={`Custom ${tab} arcana`}
        items={mine(record.data.customArcana)}
        name={(a) => a.name}
        update={(change) => up((c) => void (c.data.customArcana = editPart(c.data.customArcana ?? [], mine(c.data.customArcana), change)))}
      >
        {(a) => (
          <>
            <Tagged tags={a.tags} />
            <Book>{a.description}</Book>
            {a.parts.map((part) => (
              <CustomPart
                key={part.id}
                part={part}
                save={(change) =>
                  up((c) => {
                    const now = c.data.customArcana?.find((x) => x.id === a.id)?.parts.find((p) => p.id === part.id);
                    if (now) change(now);
                  })
                }
              />
            ))}
          </>
        )}
      </Items>
      {writing ? (
        <NewArcanum tab={tab} onCreate={handleCreate} onCancel={() => setWriting(false)} />
      ) : (
        <Action onPress={() => setWriting(true)}>Create custom arcanum</Action>
      )}
    </>
  );
}

function CustomPart({ part, save }: { part: CustomArcanumPart; save: (change: (part: CustomArcanumPart) => void) => void }) {
  const { kind, label } = part;
  if (kind === 'text')
    return <Field label={label} area value={part.value} onChange={(v) => save((p) => void (p.kind === 'text' && (p.value = v)))} />;
  if (kind === 'track')
    return (
      <Track label={label} value={part.value} max={part.max} onChange={(n) => save((p) => void (p.kind === 'track' && (p.value = n)))} />
    );
  const handleCheck = (id: string, checked: boolean) =>
    save((p) => {
      if (p.kind === 'list') for (const x of p.items) if (x.id === id) x.checked = checked;
    });
  return (
    <>
      <Name>{label}</Name>
      {part.items.map(({ id, text, checked }) => (
        <Check key={id} selected={checked} onChange={(v) => handleCheck(id, v)}>
          {text}
        </Check>
      ))}
    </>
  );
}

interface Draft {
  id: string;
  kind: Kind;
  label: string;
  /** For a list: one line for each box. */
  lines: string;
  max: number;
}
const linesOf = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
const partOf = ({ id, kind, label: typed, lines, max }: Draft): CustomArcanumPart => {
  const label = typed.trim();
  if (kind === 'text') return { id, kind, label, value: '' };
  if (kind === 'track') return { id, kind, label, max: Math.min(CUSTOM_TRACK_MAX, Math.max(1, Math.round(max) || 1)), value: 0 };
  return { id, kind, label, items: linesOf(lines).map((text) => ({ id: generateId(), text, checked: false })) };
};
/** A part without a label has no name for a screen reader. */
const isOpen = (d: Draft) => !d.label.trim() || (d.kind === 'list' && !linesOf(d.lines).length);

function NewArcanum({
  tab,
  onCreate,
  onCancel,
}: {
  tab: CustomArcanum['tab'];
  onCreate: (arcanum: CustomArcanum) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  const [tags, setTags] = useState('');
  const [description, setDescription] = useState('');
  const [parts, setParts] = useState<Draft[]>([]);
  const patch = (id: string, next: Partial<Draft>) => setParts((list) => list.map((p) => (p.id === id ? { ...p, ...next } : p)));
  const handleAdd = (kind: Kind) => setParts([...parts, { id: generateId(), kind, label: '', lines: '', max: 3 }]);
  const handleCreate = () =>
    onCreate({
      id: generateId(),
      tab,
      name: name.trim(),
      ...(tags.trim() && { tags: tags.trim() }),
      description: description.trim(),
      parts: parts.map(partOf),
    });
  const off = (!name.trim() && 'Enter a name') || (parts.some(isOpen) && 'Each part needs a label, and a list needs a line');
  return (
    <>
      <Form action="Create" off={off} onSubmit={handleCreate}>
        <Field label="Name" value={name} onChange={setName} />
        <Field label="Tags" hint="Optional, for example: fragile, magical" value={tags} onChange={setTags} />
        <Field label="Description" hint="Bold and italic only" area value={description} onChange={setDescription} />
        <Items label="Parts" items={parts} name={(p) => `${KINDS[p.kind]} ${parts.indexOf(p) + 1}`} update={setParts}>
          {(p) => (
            <>
              <Field label="Label" value={p.label} onChange={(label) => patch(p.id, { label })} />
              {p.kind === 'list' && (
                <Field
                  label="Checkboxes"
                  hint="One line for each checkbox"
                  area
                  value={p.lines}
                  onChange={(lines) => patch(p.id, { lines })}
                />
              )}
              {p.kind === 'track' && (
                <NumField
                  label="Number of checkboxes"
                  min={1}
                  max={CUSTOM_TRACK_MAX}
                  value={p.max}
                  onChange={(max) => patch(p.id, { max })}
                />
              )}
            </>
          )}
        </Items>
        <Row>
          {(Object.keys(KINDS) as Kind[]).map((kind) => (
            <Action key={kind} onPress={() => handleAdd(kind)}>
              Add {KINDS[kind].toLowerCase()}
            </Action>
          ))}
        </Row>
      </Form>
      <Action onPress={onCancel}>Cancel</Action>
    </>
  );
}
