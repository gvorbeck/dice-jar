import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Check, Counter, EmptyState, ErrorNote, Field, Hint, Loading, Select, useRun } from '@dice-jar/browser';
import { Action, Form, Items, Row, type Section, type SectionProps } from '@dice-jar/app';
import { netMode, type RollMode } from '@dice-jar/dice';
import { canBurnBrightly } from '@/lib/burnBrightly';
import { getPlaybook } from '@/lib/constants';
import { generateId } from '@/lib/id';
import { getLockReason } from '@/lib/moveLockReason';
import { parseMoveRoll } from '@/lib/parseMoveRoll';
import { bandFor, remodeRoll, resolveRollStat, rollAction, type RollResult } from '@/lib/rollDice';
import { payBurn } from '@/lib/payBurn';
import { usePlaybookMoves } from '@/lib/usePlaybookMoves';
import type { MoveDefinition, MoveRoll, RightControlSpec } from '@/model';
import { levelOf } from '@/rules/level';
import { BACKGROUND_FORCED_CHECKLIST, BACKGROUND_FORCED_MOVES } from '@/rules/moves';
import { MOVE_GROUPS } from '@/rules/moves/groups';
import { Block, Book, Marked, Name } from './custom/Rules';
import type { Sheet } from './character';

type Props = SectionProps<Sheet>;
interface Rolled {
  id: string;
  move: MoveDefinition;
  on: MoveRoll;
  dice: RollResult;
  /** The third die, kept, so that a second look cannot get a better one. */
  spare: number | null;
  burned: boolean;
  /** What the player picked, apart from the disadvantage of a marked debility. */
  chosen: RollMode;
  debility: boolean;
}

/** Where a move that the player picks stores its box. Absent: the character simply has the move. */
interface Box {
  on: boolean;
  /** A reason that the box cannot change now. */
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

/** The moves of the playbook: the picked ones first, then by name. */
export function Moves({ record, up, act }: Props) {
  const { playbook, data } = record;
  const level = levelOf(record);
  const moves = usePlaybookMoves(playbook);
  const [onlyPicked, setOnlyPicked] = useState(false);
  if (!moves.length) return <Loading what="moves" />;
  const forced = BACKGROUND_FORCED_MOVES[playbook]?.[data.background ?? ''] ?? [];
  const taken = { ...data.typeMoves, ...Object.fromEntries(forced.map((id) => [id, true])) };
  const rows = moves
    .map((move) => {
      const given = move.startingMove ? 'Starting move' : forced.includes(move.id) && 'Required by your background';
      const on = !!given || !!taken[move.id];
      // A move that is taken can always go, also when it became locked later.
      const why = given || (!on && getLockReason(move, moves, level, taken).join(', '));
      const onChange = (v: boolean) => up((c) => void ((c.data.typeMoves ??= {})[move.id] = v));
      return { move, pick: { on, why, onChange } };
    })
    .sort((a, b) => Number(b.pick.on) - Number(a.pick.on) || a.move.name.localeCompare(b.move.name))
    .filter((x) => !onlyPicked || x.pick.on);
  return (
    <>
      <Book>{getPlaybook(playbook)?.helperText ?? ''}</Book>
      <Check selected={onlyPicked} onChange={setOnlyPicked}>
        Selected only
      </Check>
      {!rows.length && <EmptyState>No moves selected.</EmptyState>}
      {rows.map((x) => (
        <Move key={x.move.id} record={record} up={up} act={act} move={x.move} pick={x.pick} />
      ))}
    </>
  );
}

/** One section for each group of moves that every character has. */
export const moveGroups: Section<Sheet>[] = MOVE_GROUPS.map(({ label, helperText, moves }) => ({
  id: label.toLowerCase().replaceAll(' ', '-'),
  title: label,
  tab: 'Common moves',
  Body: ({ record, up, act }) => (
    <>
      <Book>{helperText}</Book>
      {moves.map((move) => (
        <Move key={move.id} record={record} up={up} act={act} move={move} />
      ))}
    </>
  ),
}));

/** Moves that the player writes. Each line of the text is a paragraph, and its rolls work. */
export function CustomMoves({ record, up, act }: Props) {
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
  const [adjust, setAdjust] = useState(0); // from gear or the GM, or the value of a resource that the sheet does not know
  const [rolled, setRolled] = useState<Rolled>(); // stays here, so that an older roll can be read again
  const burning = useRun('The XP was not paid. Try again.');
  const show = (x: Rolled) => {
    setRolled(x);
    act(read(x));
  };
  const count = (store: 'typeMoveUses' | 'typeMoveUses2') => ({
    value: data[store]?.[move.id] ?? 0,
    onChange: (n: number) => up((c) => void ((c.data[store] ??= {})[move.id] = n)),
  });
  return (
    <Row className="move">
      {pick ? (
        <Check selected={on} disabled={!!pick.why} onChange={pick.onChange}>
          <Marked>{move.name}</Marked> {pick.why && `(${pick.why})`}
        </Check>
      ) : (
        !bare && (
          <Name>
            <Marked>{move.name}</Marked>
          </Name>
        )
      )}
      {move.body?.map((block, i) =>
        block.kind === 'checkbox' || block.kind === 'tracked' ? (
          <Marks key={i} record={record} up={up} move={move} kind={block.kind} items={block.items} on={on} own={marks} />
        ) : (
          <Block key={i} block={block} />
        ),
      )}
      {on && (
        <>
          {pick &&
            Array.from({ length: times }, (_, i) => (
              <Check key={i} selected={!!(taken & (1 << i))} onChange={() => handleTake(1 << i)}>
                Take {i + 2}
              </Check>
            ))}
          {first && <Slot uses={uses ?? count('typeMoveUses')} spec={first} name={move.name} />}
          {second && <Slot uses={count('typeMoveUses2')} spec={second} name={move.name} />}
          {move.takeNotes && (
            <Field
              label="Move that you chose"
              area
              value={data.typeMoveTakeNotes?.[move.id] ?? ''}
              onChange={(v) => up((c) => void ((c.data.typeMoveTakeNotes ??= {})[move.id] = v))}
            />
          )}
          {rolls && <Counter label="Adjustment" value={adjust} min={-9} max={9} onChange={setAdjust} />}
          {rolls &&
            rolls.map((roll) => (
              <Action
                key={roll.resource ?? roll.stat}
                off={burning.busy && 'One moment'}
                onPress={() => show(rollMove(record, move, roll, adjust))}
              >
                Roll +{roll.resource ?? roll.stat}
              </Action>
            ))}
          {rolled && <Again record={record} rolled={rolled} show={show} burning={burning} />}
        </>
      )}
      {move.citation && <Hint>{move.citation}</Hint>}
    </Row>
  );
}

/** What a move counts: one box, or dots. */
function Slot({ spec, name, uses: { value, onChange } }: { spec: RightControlSpec; name: string; uses: Uses }) {
  if (spec.type === 'checkbox')
    return (
      <Check selected={value === 1} onChange={(v) => onChange(Number(v))}>
        {spec.label ?? `${name} used`}
      </Check>
    );
  return <Counter className="counter--boxes" label={spec.label ?? 'Uses'} value={value} max={spec.number ?? 1} onChange={onChange} />;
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

const rollMove = (c: Sheet, move: MoveDefinition, on: MoveRoll, adjust: number): Rolled => {
  const { mod, debilityDisadvantage } = resolveRollStat(on.stat, c.data);
  const dice = rollAction(mod + adjust, debilityDisadvantage ? 'dis' : 'normal');
  return { id: crypto.randomUUID(), move, on, dice, spare: null, burned: false, chosen: 'normal', debility: debilityDisadvantage };
};

/** A reading of the dice. Each new one writes the same line of the log. */
const read = (x: Rolled) => {
  const { dice, mod, mode, total } = x.dice;
  const band = bandFor(total, x.on.bands)?.label ?? null;
  return {
    label: x.move.name,
    detail: `${dice.join(', ')} +${x.on.resource ?? x.on.stat} ${band ?? ''}`,
    total,
    tone: total >= 10 ? 'success' : total >= 7 ? 'partial' : 'failure',
    log: {
      id: x.id,
      stat: x.on.stat,
      ...(x.on.resource && { resource: x.on.resource }),
      dice,
      dropped: x.dice.dropped,
      mod,
      mode,
      band,
      burned: x.burned,
    },
  } as const;
};

const MODE_OPTIONS: { value: RollMode; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'adv', label: 'Advantage' },
  { value: 'dis', label: 'Disadvantage' },
];

type AgainProps = { record: Sheet; rolled: Rolled; show: (x: Rolled) => void; burning: ReturnType<typeof useRun> };
/** After the roll: read the same dice with (dis)advantage, or burn XP for +1 (Book 1, p. 231). */
function Again({ record, rolled: x, show, burning: { busy, err, run } }: AgainProps) {
  const { gameId = '' } = useParams();
  // The choice of the player and a marked debility cancel each other.
  const handleMode = (chosen: RollMode) => {
    const dice = remodeRoll(x.dice, netMode(chosen, x.debility ? 'dis' : 'normal'), x.spare);
    show({ ...x, chosen, dice, spare: dice.dice[2] ?? x.dice.dice[2] ?? x.spare });
  };
  // The server takes the XP first, and the page hears of it. A payment that fails gives no bonus.
  const handleBurn = async () => {
    if (!(await run(() => payBurn(gameId, record.id, record.data.statXp)))) return;
    show({ ...x, dice: { ...x.dice, mod: x.dice.mod + 1, total: x.dice.total + 1 }, burned: true });
  };
  const why = (busy && 'One moment') || (!canBurnBrightly(record.data) && 'Not enough XP');
  return (
    <Row className="again">
      <Select visible disabled={busy} label="Read the dice" value={x.chosen} options={MODE_OPTIONS} onChange={handleMode} />
      {!x.burned && (
        <Action off={why} onPress={handleBurn}>
          Burn Brightly (+1)
        </Action>
      )}
      {x.debility && x.chosen !== 'dis' && (
        <Hint>{x.chosen === 'adv' ? 'Advantage cancels your debility.' : 'Debility: disadvantage.'}</Hint>
      )}
      <ErrorNote>{err}</ErrorNote>
    </Row>
  );
}
