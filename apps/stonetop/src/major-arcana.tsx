// The major arcana. The book text is in `rules/arcana/major.ts`. What a mark does is in `lib/majorArcana.ts`.
import { Boxes } from './custom/Checks';
import { Fragment } from 'react';
import { cn } from '@dice-jar/cn';
import { EmptyState, Field, Hint, NumField } from '@dice-jar/browser';
import { Items, Picks, Row, type SectionProps } from '@dice-jar/app';
import { consequenceMarkId, parseConsequenceMarks, parseDescriptionTasks } from '@/lib/arcanaParsing';
import { useArcanumGating, type ArcanumGating } from '@/lib/useArcanumGating';
import { getMarkedFollowerCost } from '@/lib/consequenceActions';
import { newMajorEntry, toggleConsequence, withMarks } from '@/lib/majorArcana';
import { applyStatDeltas } from '@/lib/statDeltas';
import type { ArcanaConsequence, ArcanaFollowerEntry, ArcanaMajorEntry, Creature, MajorArcanum, MoveDefinition } from '@/model';
import { MAJOR_ARCANA } from '@/rules/arcana/major';
import { AddArcanum, ArcanumFollower, CustomArcana, Tagged, Track } from './arcanum';
import type { Sheet } from './character';
import { Book, Fact, Idle, Marked, Name } from './custom/Rules';
import { editUnique } from './marks';
import { Move } from './moves';

type Props = SectionProps<Sheet>;
const bookOf = (id: string) => MAJOR_ARCANA.find((a) => a.id === id);

export default function MajorArcana({ record, up, act }: Props) {
  const list = record.data.arcanaMajor ?? [];
  const handleAdd = ({ id }: MajorArcanum) =>
    up((c) => {
      const now = (c.data.arcanaMajor ??= []);
      if (!now.some((a) => a.id === id)) now.push(newMajorEntry(id));
    });
  return (
    <>
      <Row>
        <AddArcanum kind="Major" hint="e.g. staff, cloak, sword…" all={MAJOR_ARCANA} owned={list} onAdd={handleAdd} />
      </Row>
      {!list.length && !record.data.customArcana?.some((a) => a.tab === 'major') && (
        <EmptyState>No major arcana yet. Add one when your character is assigned their arcanum.</EmptyState>
      )}
      <Items
        label="Major arcana"
        items={list}
        name={(x) => bookOf(x.id)?.name ?? x.id}
        update={(change) => up((c) => void (c.data.arcanaMajor = editUnique(c.data.arcanaMajor, change)))}
      >
        {(x) => {
          const arcanum = bookOf(x.id);
          return arcanum ? (
            <Arcanum record={record} up={up} act={act} arcanum={arcanum} entry={x} />
          ) : (
            <Hint>This version cannot show it.</Hint>
          );
        }}
      </Items>
      <CustomArcana record={record} up={up} tab="major" />
    </>
  );
}

/** What each part of one arcanum gets. */
interface Parts extends Pick<Props, 'record' | 'up' | 'act'> {
  arcanum: MajorArcanum;
  entry: ArcanaMajorEntry;
  gating: ArcanumGating;
  save: (change: (entry: ArcanaMajorEntry) => void) => void;
  /** Marks a box, and gives the character what comes with it. */
  mark: (id: string, on: boolean) => void;
  /** Saves the count of a tracker. */
  track: (id: string) => (n: number) => void;
}

function Arcanum({ record, up, act, arcanum, entry }: Pick<Props, 'record' | 'up' | 'act'> & Pick<Parts, 'arcanum' | 'entry'>) {
  const gating = useArcanumGating(arcanum, entry);
  const edit = (change: (entry: ArcanaMajorEntry, c: Sheet) => ArcanaMajorEntry) =>
    up((c) => {
      const all = c.data.arcanaMajor ?? [];
      const i = all.findIndex((a) => a.id === entry.id);
      if (all[i]) all[i] = change(all[i], c);
    });
  const save: Parts['save'] = (change) =>
    edit((e) => {
      change(e);
      return e;
    });
  const mark: Parts['mark'] = (id, on) =>
    edit((e, c) => {
      const { entry: next, effects } = toggleConsequence(e, id, on);
      if (effects) Object.assign(c.data, applyStatDeltas(c.data, effects.statDeltas), effects.dataPatch);
      return next;
    });
  const track: Parts['track'] = (id) => (n) => save((e) => void ((e.trackerValues ??= {})[id] = n));
  const parts: Parts = { record, up, act, arcanum, entry, gating, save, mark, track };
  const { proseBefore, tasks: inText, proseAfter } = parseDescriptionTasks(arcanum.description);
  const marks = arcanum.frontTrackers.find((t) => t.role === 'marks');
  const tasks = inText.length ? inText : marks?.tasks;
  return (
    <>
      <Tagged weight={arcanum.weight} tags={arcanum.tags} />
      <Book>{proseBefore}</Book>
      {tasks && marks && (
        <Row className="tasks">
          {tasks.map((task, i) => (
            <Boxes key={i} text={task} on={[!!entry.consequencesMarked?.[`task-${i}`]]} onChange={(_, v) => mark(`task-${i}`, v)} />
          ))}
          <Hint live>{`${entry.marksValue} / ${marks.max} tasks completed`}</Hint>
        </Row>
      )}
      {!tasks && marks && (
        <FrontTrack
          label={marks.label}
          name={`${arcanum.name}: ${marks.label}`}
          value={entry.marksValue}
          max={marks.max}
          onChange={(n) => edit((e) => withMarks(e, n))}
        />
      )}
      {arcanum.frontTrackers
        .filter((t) => t.role !== 'marks')
        .map((t) => (
          <FrontTrack
            key={t.id}
            label={t.label}
            name={t.label}
            value={entry.trackerValues?.[t.id] ?? 0}
            max={t.max}
            onChange={track(t.id)}
          />
        ))}
      <Book>{proseAfter}</Book>
      {arcanum.baseMoves && (
        <Row className="columns">
          {arcanum.baseMoves.map((move) => (
            <ArcanumMove key={move.id} parts={parts} move={move} />
          ))}
        </Row>
      )}
      {gating.unlocked && <Back parts={parts} />}
    </>
  );
}

type FrontTrackProps = { label: string; name: string; value: number; max: number; onChange: (n: number) => void };
/** The dots on the front of the card, with their count beside them. */
const FrontTrack = ({ label, name, value, max, onChange }: FrontTrackProps) => (
  <Row className="front-track">
    <Track label={name} value={value} max={max} onChange={onChange} />
    <Hint>{`${value} / ${max} ${label}`}</Hint>
  </Row>
);

/** The back of the card: moves, consequences and followers, in the order of the book. */
function Back({ parts }: { parts: Parts }) {
  const { arcanum, gating } = parts;
  if (!arcanum.back) return null;
  return (
    <Row className="mystery mystery--major">
      <Name>{arcanum.back.label}</Name>
      {arcanum.back.sections.map(({ label, creature, content, note }) => {
        const cx = cn('mystery__part', content.every((x) => !('value' in x || 'follower' in x)) && 'columns');
        return (
          <Fragment key={label}>
            <Name>{label}</Name>
            {creature && gating.projectedCreature && <CreatureCard parts={parts} creature={gating.projectedCreature} />}
            <Row className={cx}>
              {content.map((item) => (
                <BackItem key={item.id} parts={parts} item={item} />
              ))}
            </Row>
            <Book>{note ?? ''}</Book>
          </Fragment>
        );
      })}
    </Row>
  );
}

type Item = NonNullable<MajorArcanum['back']>['sections'][number]['content'][number];
function BackItem({ parts, item }: { parts: Parts; item: Item }) {
  if ('follower' in item) return <BackFollower parts={parts} item={item} />;
  if ('value' in item) return <Consequence parts={parts} item={item} />;
  return <ArcanumMove parts={parts} move={item} />;
}

/** A move with its own box is a choice. Each other move comes with the arcanum, or with a number of marks. */
function ArcanumMove({ parts, move }: { parts: Parts; move: MoveDefinition }) {
  const { record, up, act, entry, gating, save, track } = parts;
  const { requirement, dotOverride } = gating.getMoveGating(move);
  const why = requirement.join(', ');
  const isChoice = !!move.requires?.length || !!move.selectable;
  const picked = isChoice && !!entry.mysteryMovesChecked?.[move.id];
  const pick = {
    on: picked,
    why: !picked && why,
    onChange: (v: boolean) => save((e) => void ((e.mysteryMovesChecked ??= {})[move.id] = v)),
  };
  return (
    <Move
      record={record}
      up={up}
      act={act}
      move={dotOverride ? { ...move, rightControl: dotOverride } : move}
      pick={isChoice || why ? pick : undefined}
      uses={{ value: entry.trackerValues?.[move.id] ?? 0, onChange: track(move.id) }}
      marks={{
        on: entry.bodyChecks?.[move.id] ?? {},
        onChange: (id, v) => save((e) => void (((e.bodyChecks ??= {})[move.id] ??= {})[id] = v)),
      }}
    />
  );
}

/** A consequence, and the ones that it opens. */
function Consequence({ parts, item, off = false }: { parts: Parts; item: ArcanaConsequence; off?: boolean }) {
  const { entry, gating, save, mark, track } = parts;
  const { id, tracker, table } = item;
  const boxes = gating.getConsequenceCheckedMarks(id, item.value, item.checkboxes);
  const { text } = parseConsequenceMarks(item.value);
  const on = !!boxes[0];
  return (
    <>
      <Row className="consequence">
        <Boxes text={text} on={boxes} off={off} onChange={(i, v) => mark(consequenceMarkId(id, i), v)} />
        {tracker && (
          <Idle off={!on}>
            <Track label={tracker.label} value={entry.trackerValues?.[id] ?? 0} max={tracker.max} onChange={track(id)} />
          </Idle>
        )}
      </Row>
      {table && (
        <Row className="roll-table">
          {table.columnHeaders.map((head) => (
            <Hint key={head}>{head}</Hint>
          ))}
          <Picks
            label={table.columnHeaders.join(', ')}
            value={entry.consequenceTableChoice?.[id] ?? ''}
            onChange={(row) => save((e) => void ((e.consequenceTableChoice ??= {})[id] = row))}
            options={table.rows.map((row) => ({
              value: row.id,
              label: row.roll,
              text: row.cells.map((cell) => <Marked key={cell}>{cell}</Marked>),
              off: !on && 'Mark the consequence first',
            }))}
          />
        </Row>
      )}
      {item.children && (
        <Row className="consequence__more">
          {item.children.map((child) => (
            <Consequence key={child.id} parts={parts} item={child} off={!on} />
          ))}
        </Row>
      )}
    </>
  );
}

function BackFollower({ parts, item: { id, follower, requiresConsequence: needs } }: { parts: Parts; item: ArcanaFollowerEntry }) {
  const { arcanum, entry, save, track } = parts;
  const marked = entry.consequencesMarked ?? {};
  const cost = getMarkedFollowerCost(arcanum, marked, id); // a consequence can replace it
  const opener = arcanum.back?.sections.flatMap((s) => s.content).find((x): x is ArcanaConsequence => x.id === needs && 'value' in x);
  return (
    <ArcanumFollower
      follower={cost === undefined ? follower : { ...follower, cost }}
      why={!!needs && !marked[needs] && `Gained when you mark: “${opener?.value ?? needs}”`}
      hp={entry.followerHp?.[id]}
      onHp={(i, n) =>
        save((e) => void (((e.followerHp ??= {})[id] ??= Array<number>(follower.hpCount ?? 1).fill(follower.hp ?? 0))[i] = n))
      }
      loyalty={entry.trackerValues?.[id]}
      onLoyalty={track(id)}
      dice={entry.bodyInputs?.[id]}
      onDie={(row, v) => save((e) => void (((e.bodyInputs ??= {})[id] ??= {})[row] = v))}
      marks={entry.bodyChecks?.[id]}
      update={(change) => save((e) => change(((e.bodyChecks ??= {})[id] ??= {})))}
    />
  );
}

/** The servant of the Mindgem. The marked consequences change its text. The player changes its name, HP, armor and Loyalty. */
function CreatureCard({ parts: { save }, creature }: { parts: Parts; creature: Creature }) {
  const set = (next: Pick<Partial<Creature>, 'name' | 'hp' | 'armor' | 'loyalty'>) =>
    save((e) => void (e.mysteryCreature = { ...(e.mysteryCreature ?? creature), ...next }));
  return (
    <Row className="creature">
      <Row className="creature__text">
        <Field label="Creature name" placeholder="Name" value={creature.name ?? ''} onChange={(name) => set({ name })} />
        <Tagged tags={creature.tags} />
        {creature.qualities?.map((q) => (
          <Fact key={q.label} label={q.label}>
            {q.value}
          </Fact>
        ))}
        {!creature.hideLoyalty && <Track label="Loyalty" value={creature.loyalty ?? 0} max={3} onChange={(loyalty) => set({ loyalty })} />}
        <Hint>Moves</Hint>
        <Book>{(creature.moves ?? []).map((move) => `- ${move}`).join('\n')}</Book>
        <Book>{creature.notes ?? ''}</Book>
      </Row>
      <Row className="numbers">
        <NumField
          label="HP"
          hint={creature.hpMax && `Max ${creature.hpMax}`}
          value={Number(creature.hp ?? 0)}
          onChange={(n) => set({ hp: String(n) })}
        />
        <NumField label="Armor" hint={creature.armorNote} value={Number(creature.armor ?? 0)} onChange={(n) => set({ armor: String(n) })} />
      </Row>
    </Row>
  );
}
