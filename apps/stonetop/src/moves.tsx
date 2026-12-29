import { useState } from 'react';
import { Check, Counter, EmptyState, Field, Hint, Loading } from '@dice-jar/browser';
import { Form, Items, Row, type SectionProps } from '@dice-jar/app';
import { getPlaybook } from '@/lib/constants';
import { generateId } from '@/lib/id';
import { getLockReason } from '@/lib/moveLockReason';
import { parseMoveRoll } from '@/lib/parseMoveRoll';
import { usePlaybookMoves } from '@/lib/usePlaybookMoves';
import type { MoveDefinition, RightControlSpec } from '@/model';
import { levelOf } from '@/rules/level';
import { BACKGROUND_FORCED_CHECKLIST, BACKGROUND_FORCED_MOVES } from '@/rules/moves';
import { MOVE_GROUPS } from '@/rules/moves/groups';
import { Collapse, Text } from '@/ui';
import { Roll } from './custom/Roll';
import { Block, Citation, Idle, Marked, Name, Said } from './custom/Rules';
import type { Sheet } from './character';

type Props = SectionProps<Sheet>;
type Bare = Pick<Props, 'record' | 'up' | 'act'>;
/** Where a move that the player picks stores its box. Absent: the character simply has the move. */
interface Box {
  on: boolean;
  /** Where the move comes from. The player cannot take it off. */
  given?: string | false;
  /** A reason that the player cannot take it now. */
  why?: string | false;
  onChange: (on: boolean) => void;
}
interface BodyMarks {
  on: Record<string, boolean>;
  onChange: (id: string, on: boolean) => void;
}
interface Uses {
  value: number;
  onChange: (n: number) => void;
}

const BY_BACKGROUND = 'Required by your background';
/** The moves of the playbook: the picked ones first, then by name. */
function PlaybookMoves({ record, up, act, onlyPicked }: Bare & { onlyPicked: boolean }) {
  const { playbook, data } = record;
  const level = levelOf(record);
  const moves = usePlaybookMoves(playbook);
  if (!moves.length) return <Loading what="moves" />;
  const forced = BACKGROUND_FORCED_MOVES[playbook]?.[data.background ?? ''] ?? [];
  const taken = { ...data.typeMoves, ...Object.fromEntries(forced.map((id) => [id, true])) };
  const rows = moves
    .map((move) => {
      const given = move.startingMove ? 'Starting move' : forced.includes(move.id) && BY_BACKGROUND;
      const on = !!given || !!taken[move.id];
      // A move that is taken can always go, also when it became locked later.
      const why = !on && getLockReason(move, moves, level, taken).join(', ');
      const onChange = (v: boolean) => up((c) => void ((c.data.typeMoves ??= {})[move.id] = v));
      return { move, pick: { on, given, why, onChange } };
    })
    .sort((a, b) => Number(b.pick.on) - Number(a.pick.on) || a.move.name.localeCompare(b.move.name))
    .filter((x) => !onlyPicked || x.pick.on);
  return (
    <>
      <Text color="muted">{getPlaybook(playbook)?.helperText ?? ''}</Text>
      {!rows.length && <EmptyState>No moves selected.</EmptyState>}
      {rows.map((x) => (
        <Move key={x.move.id} record={record} up={up} act={act} move={x.move} pick={x.pick} />
      ))}
    </>
  );
}

/** The moves that every character has are in closed groups. The moves of the playbook stay in sight. */
export function Moves({ record, up, act }: Props) {
  const [onlyPicked, setOnlyPicked] = useState(false);
  const toggle = (
    <Check selected={onlyPicked} onChange={setOnlyPicked}>
      Selected only
    </Check>
  );
  return (
    <>
      {MOVE_GROUPS.map(({ label, helperText, moves }) => (
        <Collapse key={label} label={label}>
          <Text color="muted">{helperText}</Text>
          {moves.map((move) => (
            <Move key={move.id} record={record} up={up} act={act} move={move} />
          ))}
        </Collapse>
      ))}
      <Collapse label="Custom Moves">
        <CustomMoves record={record} up={up} act={act} />
      </Collapse>
      <Collapse label={`${getPlaybook(record.playbook)?.label} Moves`} defaultOpen action={toggle}>
        <PlaybookMoves record={record} up={up} act={act} onlyPicked={onlyPicked} />
      </Collapse>
    </>
  );
}

/** Moves that the player writes. Each line of the text is a paragraph, and its rolls work. */
function CustomMoves({ record, up, act }: Bare) {
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const moves = record.data.customMoves ?? [];
  const handleAdd = () => {
    const move = { id: generateId(), name: name.trim(), text: text.trim() };
    up((c) => void (c.data.customMoves ??= []).push(move));
    setName('');
    setText('');
  };
  return (
    <>
      <Hint>These moves apply only to specific game or setting elements, and only if you choose to use them. Consult your GM.</Hint>
      {!moves.length && <EmptyState>No custom moves yet.</EmptyState>}
      <Items
        label="Custom moves"
        items={moves}
        name={(m) => m.name}
        update={(change) => up((c) => void (c.data.customMoves = change(c.data.customMoves ?? [])))}
      >
        {(m) => <Move record={record} up={up} act={act} bare move={{ id: m.id, name: m.name, body: paragraphs(m.text) }} />}
      </Items>
      <Form action="Add move" off={(!name.trim() || !text.trim()) && 'Name and text'} onSubmit={handleAdd}>
        <Field label="Move name" value={name} onChange={setName} />
        <Field label="Move text" hint="Bold and italic only" area value={text} onChange={setText} />
      </Form>
    </>
  );
}
const paragraphs = (text: string) =>
  text
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => ({ kind: 'para' as const, text: line }));

/** One move: its box, its text, and what the player tracks while it is taken. */
export function Move(
  props: Pick<Props, 'record' | 'up' | 'act'> & {
    move: MoveDefinition;
    pick?: Box | undefined;
    /** Dots that are stored outside the moves of the playbook. */
    uses?: Uses | undefined;
    /** Boxes in the text that are stored outside the moves of the playbook. */
    marks?: BodyMarks;
    /** The name is already in the row around it. */
    bare?: boolean;
  },
) {
  const { record, up, act, move, pick, uses, marks, bare } = props;
  const { data } = record;
  const on = pick?.on ?? true;
  const [first, second] = move.rightControl ?? [];
  const times = (move.leftControl ?? 1) - 1; // the first box takes the move
  const taken = data.typeMoveTakes?.[move.id] ?? 0; // one bit for each box
  const handleTake = (bit: number) =>
    up((c) => {
      const takes = (c.data.typeMoveTakes ??= {});
      takes[move.id] = (takes[move.id] ?? 0) ^ bit;
    });
  const rolls = on && parseMoveRoll(move);
  const count = (store: 'typeMoveUses' | 'typeMoveUses2') => ({
    value: data[store]?.[move.id] ?? 0,
    onChange: (n: number) => up((c) => void ((c.data[store] ??= {})[move.id] = n)),
  });
  const name = <Marked>{move.name}</Marked>;
  const reason = pick && (pick.given || pick.why);
  return (
    <Row className="move">
      {!bare && (
        <Row className="move__head">
          {pick ? (
            <Check selected={on} disabled={!!reason} onChange={pick.onChange}>
              {name} {reason && <Said>({reason})</Said>}
            </Check>
          ) : (
            <Name>{name}</Name>
          )}
          {pick && times > 0 && (
            <Row className="takes">
              {Array.from({ length: times }, (_, i) => (
                <Check key={i} selected={on && !!(taken & (1 << i))} disabled={!on} onChange={() => handleTake(1 << i)}>
                  <Said>Take {i + 2}</Said>
                </Check>
              ))}
            </Row>
          )}
          <Idle off={!on}>
            {first && <Slot uses={uses ?? count('typeMoveUses')} spec={first} name={move.name} />}
            {second && <Slot uses={count('typeMoveUses2')} spec={second} name={move.name} />}
          </Idle>
        </Row>
      )}
      <Row className="move__body">
        {rolls && <Roll record={record} act={act} move={move} rolls={rolls} />}
        {pick?.why && <Hint>{pick.why}</Hint>}
        {pick?.given === BY_BACKGROUND && <Hint>{pick.given}</Hint>}
        {move.body?.map((block, i) =>
          block.kind === 'checkbox' || block.kind === 'tracked' ? (
            <Marks key={i} record={record} up={up} move={move} kind={block.kind} items={block.items} on={on} own={marks} />
          ) : (
            <Block key={i} block={block} />
          ),
        )}
        {move.takeNotes && (
          <Field
            label="Move that you chose"
            placeholder="Note which move you chose…"
            area
            disabled={!on}
            value={data.typeMoveTakeNotes?.[move.id] ?? ''}
            onChange={(v) => up((c) => void ((c.data.typeMoveTakeNotes ??= {})[move.id] = v))}
          />
        )}
        {move.citation && <Citation>{move.citation}</Citation>}
      </Row>
    </Row>
  );
}

/** What a move counts: one box, or dots. */
function Slot({ spec, name, uses: { value, onChange } }: { spec: RightControlSpec; name: string; uses: Uses }) {
  if (spec.type === 'checkbox')
    return (
      <Check selected={value === 1} onChange={(v) => onChange(Number(v))}>
        {spec.label ?? <Said>{name} used</Said>}
      </Check>
    );
  return (
    <Counter
      className="counter--boxes"
      label={spec.label ?? 'Uses'}
      note={spec.label ?? ''}
      value={value}
      max={spec.number ?? 1}
      onChange={onChange}
    />
  );
}

type MarksProps = Pick<Props, 'record' | 'up'> & {
  move: MoveDefinition;
  kind: 'checkbox' | 'tracked';
  items: { id: string; label: string }[];
  on: boolean;
  own: BodyMarks | undefined;
};
/** The boxes inside a move. A `tracked` box stores the level at which it was marked, and there are as many marks as levels. */
function Marks({ record, up, move, kind, items, on, own }: MarksProps) {
  const { playbook, data } = record;
  const level = levelOf(record);
  const given = BACKGROUND_FORCED_CHECKLIST[playbook]?.[data.background ?? '']?.[move.id] ?? [];
  const levels = data.typeMoveCheckListLevels?.[move.id] ?? {};
  const spent = kind === 'tracked' && Object.keys(levels).length >= level;
  const handleMark = (id: string, v: boolean) =>
    own
      ? own.onChange(id, v)
      : up((c) => {
          if (kind === 'checkbox') return void (((c.data.typeMoveCheckList ??= {})[move.id] ??= {})[id] = v);
          const marks = ((c.data.typeMoveCheckListLevels ??= {})[move.id] ??= {});
          if (v) marks[id] = level;
          else delete marks[id];
        });
  return items.map(({ id, label }) => {
    const marked = own?.on[id] || given.includes(id) || (kind === 'tracked' ? id in levels : !!data.typeMoveCheckList?.[move.id]?.[id]);
    return (
      <Check key={id} selected={marked} disabled={!on || given.includes(id) || (spent && !marked)} onChange={(v) => handleMark(id, v)}>
        <Marked>{label.replace('___', String(levels[id] ?? '___'))}</Marked>
      </Check>
    );
  });
}
