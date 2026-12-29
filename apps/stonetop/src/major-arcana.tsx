// The major arcana. The book text is in `rules/arcana/major.ts`. What a mark does is in `lib/majorArcana.ts`.
import { Check, Counter, EmptyState, Hint } from '@dice-jar/browser';
import { Facts, Items, Picks, type SectionProps } from '@dice-jar/app';
import { consequenceMarkId, parseConsequenceMarks, parseDescriptionTasks } from '@/character/sections/Arcana/arcanaParsing';
import { useArcanumGating, type ArcanumGating } from '@/character/sections/Arcana/useArcanumGating';
import { getMarkedFollowerCost } from '@/lib/consequenceActions';
import { newMajorEntry, toggleConsequence, withMarks } from '@/lib/majorArcana';
import { applyStatDeltas } from '@/lib/statDeltas';
import type { ArcanaConsequence, ArcanaFollowerEntry, ArcanaMajorEntry, Creature, MajorArcanum, MoveDefinition } from '@/model';
import { MAJOR_ARCANA } from '@/rules/arcana/major';
import { AddArcanum, ArcanumFollower, CustomArcana, Tagged, Track } from './arcana';
import type { Sheet } from './character';
import { Book, Marked, Name } from './custom/Rules';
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
      {!list.length && <EmptyState>No major arcana yet. Add one when your character is assigned their arcanum.</EmptyState>}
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
      <AddArcanum noun="major arcana" all={MAJOR_ARCANA} owned={list} onAdd={handleAdd} />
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
      {tasks?.map((task, i) => (
        <Check key={i} selected={!!entry.consequencesMarked?.[`task-${i}`]} onChange={(v) => mark(`task-${i}`, v)}>
          <Marked>{task}</Marked>
        </Check>
      ))}
      {tasks && marks && <Hint live>{`${entry.marksValue} / ${marks.max} tasks completed`}</Hint>}
      {!tasks && marks && (
        <Track
          label={`${arcanum.name}: ${marks.label}`}
          value={entry.marksValue}
          max={marks.max}
          onChange={(n) => edit((e) => withMarks(e, n))}
        />
      )}
      {arcanum.frontTrackers
        .filter((t) => t.role !== 'marks')
        .map((t) => (
          <Track key={t.id} label={t.label} value={entry.trackerValues?.[t.id] ?? 0} max={t.max} onChange={track(t.id)} />
        ))}
      <Book>{proseAfter}</Book>
      {arcanum.baseMoves?.map((move) => (
        <ArcanumMove key={move.id} parts={parts} move={move} />
      ))}
      {gating.unlocked && <Back parts={parts} />}
    </>
  );
}

/** The back of the card: moves, consequences and followers, in the order of the book. */
function Back({ parts }: { parts: Parts }) {
  const { arcanum, gating } = parts;
  if (!arcanum.back) return null;
  return (
    <>
      <Name>{arcanum.back.label}</Name>
      {arcanum.back.sections.flatMap(({ label, creature, content, note }) => [
        <Name key={label}>{label}</Name>,
        creature && gating.projectedCreature && (
          <CreatureCard key={`${label}-creature`} parts={parts} creature={gating.projectedCreature} />
        ),
        ...content.map((item) =>
          'follower' in item ? (
            <BackFollower key={item.id} parts={parts} item={item} />
          ) : 'value' in item ? (
            <Consequence key={item.id} parts={parts} item={item} />
          ) : (
            <ArcanumMove key={item.id} parts={parts} move={item} />
          ),
        ),
        <Book key={`${label}-note`}>{note ?? ''}</Book>,
      ])}
    </>
  );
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
      {boxes.map((checked, i) => (
        <Check key={i} selected={checked} disabled={off} onChange={(v) => mark(consequenceMarkId(id, i), v)}>
          <Marked>{boxes.length > 1 ? `${text} (mark ${i + 1} of ${boxes.length})` : text}</Marked>
        </Check>
      ))}
      {tracker && on && <Track label={tracker.label} value={entry.trackerValues?.[id] ?? 0} max={tracker.max} onChange={track(id)} />}
      {table && (
        <Picks
          label={table.columnHeaders.join(', ')}
          value={entry.consequenceTableChoice?.[id] ?? ''}
          onChange={(row) => save((e) => void ((e.consequenceTableChoice ??= {})[id] = row))}
          options={table.rows.map((row) => ({
            value: row.id,
            label: row.roll,
            text: <Marked>{row.cells.join(' · ')}</Marked>,
            off: !on && 'Mark the consequence first',
          }))}
        />
      )}
      {item.children?.map((child) => (
        <Consequence key={child.id} parts={parts} item={child} off={!on} />
      ))}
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

/** The servant of the Mindgem. The marked consequences change its text. The player changes HP, armor and Loyalty. */
function CreatureCard({ parts: { save }, creature }: { parts: Parts; creature: Creature }) {
  const set = (next: Pick<Partial<Creature>, 'hp' | 'armor' | 'loyalty'>) =>
    save((e) => void (e.mysteryCreature = { ...(e.mysteryCreature ?? creature), ...next }));
  return (
    <>
      <Tagged tags={creature.tags} />
      <Facts rows={(creature.qualities ?? []).map((q) => ({ label: q.label, value: q.value.replaceAll('*', '') }))} />
      <Counter
        label={creature.hpMax ? `HP (max ${creature.hpMax})` : 'HP'}
        value={Number(creature.hp ?? 0)}
        onChange={(n) => set({ hp: String(n) })}
      />
      <Counter
        label={creature.armorNote ? `Armor (${creature.armorNote})` : 'Armor'}
        value={Number(creature.armor ?? 0)}
        onChange={(n) => set({ armor: String(n) })}
      />
      {!creature.hideLoyalty && <Track label="Loyalty" value={creature.loyalty ?? 0} max={3} onChange={(loyalty) => set({ loyalty })} />}
      <Book>{(creature.moves ?? []).map((move) => `- ${move}`).join('\n')}</Book>
      <Book>{creature.notes ?? ''}</Book>
    </>
  );
}
