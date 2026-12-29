// What the minor and the major arcana have in common.
import { useState, type ReactNode } from 'react';
import { Check, Counter, Field, Hint, NumField } from '@dice-jar/browser';
import { cn } from '@dice-jar/cn';
import { Action, Form, Items, Row, type SectionProps } from '@dice-jar/app';
import { CUSTOM_TRACK_MAX } from '@/lib/constants';
import { generateId } from '@/lib/id';
import type { ArcanaFollower, CustomArcanum, CustomArcanumPart } from '@/model';
import type { Sheet } from './character';
import { Icon } from '@/ui';
import { Dialog, PickDialog, type Pickable } from './custom/Dialog';
import { Book, Fact, Idle, Marked, Name, Said, Weight } from './custom/Rules';
import { Checks, type Marks } from './custom/Checks';
import { editPart } from './marks';

type Props = SectionProps<Sheet>;

/** The weight and the tags, under the name. */
export const Tagged = ({ weight = 0, tags }: { weight?: number | undefined; tags: string | undefined }) => {
  // Some book tags already start with the weight.
  const text = weight ? tags?.replace(/^(?:◊\s*,?\s*)+/, '') : tags;
  if (!weight && !text) return null;
  return (
    <Row className="tags">
      {weight > 0 && <Weight of={weight} />}
      {text && <Hint>{text}</Hint>}
    </Row>
  );
};

/** One line of the book with its box, or with more than one: a thing that can happen again. */
export function Boxes({
  text,
  on,
  off = false,
  onChange,
}: {
  text: string;
  on: readonly boolean[];
  off?: boolean;
  onChange: (index: number, on: boolean) => void;
}) {
  const box = (i: number, label: ReactNode) => (
    <Check key={i} selected={!!on[i]} disabled={off} onChange={(v) => onChange(i, v)}>
      {label}
    </Check>
  );
  if (on.length === 1) return box(0, <Marked>{text}</Marked>);
  return (
    <Row className="boxes">
      {on.map((_, i) => box(i, <Said>{`${text} (mark ${i + 1} of ${on.length})`}</Said>))}
      <Marked>{text}</Marked>
    </Row>
  );
}

/** Dots in a row that count up. */
export const Track = ({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (n: number) => void }) => (
  <Counter className="counter--boxes" label={label} value={value} max={max} onChange={onChange} />
);

/** Adds one arcanum of the book. The list shows only the ones that the character does not have. */
export function AddArcanum<T extends Pickable>({
  kind,
  hint,
  all,
  owned,
  onAdd,
}: {
  kind: 'Minor' | 'Major';
  hint: string;
  all: readonly T[];
  owned: readonly { id: string }[];
  onAdd: (item: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const free = all.filter((x) => !owned.some((o) => o.id === x.id));
  const title = `Add ${kind} Arcanum`;
  return (
    <>
      <Action className="btn--sm" onPress={() => setOpen(true)}>
        <Icon name="plus" size="small" />
        {title}
      </Action>
      {open && (
        <PickDialog
          title={title}
          noun={`${kind.toLowerCase()} arcana`}
          search={hint}
          items={free}
          onPick={onAdd}
          onClose={() => setOpen(false)}
        />
      )}
    </>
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
  const cx = cn('follower', why && 'follower--off');
  return (
    <Row className={cx}>
      <Name>{f.name}</Name>
      <Tagged tags={f.tags} />
      <Row className="follower__numbers">
        {f.hp !== undefined &&
          Array.from({ length: count }, (_, i) => (
            <NumField
              key={i}
              label={count > 1 ? `HP ${i + 1}` : 'HP'}
              hint={`/${f.hp}`}
              max={f.hp}
              disabled={!!why}
              value={hp?.[i] ?? f.hp}
              onChange={(n) => onHp(i, n)}
            />
          ))}
        {f.armor !== undefined && <Fact label="Armor">{String(f.armor)}</Fact>}
        {f.damage && <Fact label="Damage">{f.damage}</Fact>}
      </Row>
      {f.loyalty !== undefined && (
        <Idle off={!!why}>
          <Track label="Loyalty" value={loyalty ?? 0} max={f.loyalty} onChange={onLoyalty} />
        </Idle>
      )}
      <Fact label="Instinct:">{f.instinct}</Fact>
      {f.qualities && (
        <>
          <Hint>Moves</Hint>
          <Book>{f.qualities.map((q) => `- ${q}`).join('\n')}</Book>
        </>
      )}
      {f.cost && <Fact label="Cost:">{f.cost}</Fact>}
      {aspects && (
        <>
          <Book>{aspects.intro ?? ''}</Book>
          {aspects.rows.map(({ id, label, options }) => (
            <Row key={id} className="aspect">
              <Field
                label={`${leadOf(label)} die`}
                inputMode="numeric"
                disabled={!!why}
                value={dice[id] ?? ''}
                onChange={(v) => isFace(v, aspects) && onDie?.(id, v)}
              />
              <Marked>{label}</Marked>
              {options && update && (
                <Checks label={leadOf(label)} items={options.map((o) => ({ ...o, off: why ?? false }))} marks={marks} update={update} />
              )}
            </Row>
          ))}
          <Book>{aspects.footer ?? ''}</Book>
        </>
      )}
      {why && <Hint>{why}</Hint>}
    </Row>
  );
}
/** The box of a die takes a number on the die, and nothing for a die that was not rolled. */
const isFace = (text: string, { min, max }: { min: number; max: number }) => !text || (Number(text) >= min && Number(text) <= max);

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
      <Action className="btn--sm" onPress={() => setWriting(true)}>
        <Icon name="plus" size="small" />
        Create custom arcanum
      </Action>
      {writing && <NewArcanum tab={tab} onCreate={handleCreate} onCancel={() => setWriting(false)} />}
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
    <Dialog title="Create custom arcanum" onClose={onCancel}>
      <Form action="Create" off={off} onSubmit={handleCreate}>
        <Field label="Name" value={name} onChange={setName} />
        <Field label="Tags" hint="Optional, for example: fragile, magical" value={tags} onChange={setTags} />
        <Field label="Description" hint="Bold and italic only" area rows={4} value={description} onChange={setDescription} />
        <Items label="Parts" items={parts} name={(p) => `${KINDS[p.kind]} ${parts.indexOf(p) + 1}`} update={setParts}>
          {(p) => (
            <>
              <Field label={`${KINDS[p.kind]} label`} value={p.label} onChange={(label) => patch(p.id, { label })} />
              {p.kind === 'list' && (
                <Field
                  label="Checkboxes"
                  hint="One line for each checkbox"
                  area
                  rows={3}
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
        <Row className="kinds">
          {(Object.keys(KINDS) as Kind[]).map((kind) => (
            <Action key={kind} className="btn--sm" onPress={() => handleAdd(kind)}>
              <Icon name="plus" size="small" />
              {KINDS[kind]}
            </Action>
          ))}
        </Row>
        <Action onPress={onCancel}>Cancel</Action>
      </Form>
    </Dialog>
  );
}
