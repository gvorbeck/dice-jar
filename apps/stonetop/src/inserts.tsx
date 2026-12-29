// The parts that a player can add to any character. The ID of an insert is stored, so it never changes.
import { Check, EmptyState, Field, Hint } from '@dice-jar/browser';
import { Action, Facts, Picks, type Section, type SectionProps } from '@dice-jar/app';
import {
  INSERT_INSTINCT_OPTIONS,
  INSERT_PURPOSE_OPTIONS,
  STRANGE_APPETITE_PICKS,
  THRALL_IMPULSE_OPTIONS,
  THRALL_INSTINCT_OPTIONS,
} from '@/lib/insertSharedData';
import {
  GHOST_CONSEQUENCE_LABELS,
  GHOST_MOVES,
  POLTERGEIST_MOVE,
  REVENANT_CONSEQUENCE_LABELS,
  REVENANT_MOVES,
  THRALL_MARK_DEFINITIONS,
  THRALL_MOVES,
} from '@/rules/moves/inserts';
import type { Sheet } from './character';
import { Book, Name } from './custom/Rules';
import { Checks, options, OrOwn } from './fields';
import { editFeatures } from './marks';
import { Move } from './moves';
import { part } from './part';

type Props = SectionProps<Sheet>;
const IDS = ['Revenant', 'Ghost', 'Thrall', 'Followers'];
const has = (id: string) => (c: Sheet) => !!c.data.inserts?.includes(id);

/** Adds and removes the inserts. An insert that this build does not know stays, and has no button. */
export function Inserts({ record, up }: Props) {
  const inserts = record.data.inserts ?? [];
  const handleRemove = (id: string) =>
    up((c) => {
      c.data.inserts = (c.data.inserts ?? []).filter((x) => x !== id);
      if (id === 'Followers') delete c.data.playbookFeatures?.followers;
    });
  return (
    <>
      <Facts rows={inserts.filter((id) => !IDS.includes(id)).map((id) => ({ label: id, value: 'This version cannot show it.' }))} />
      {IDS.map((id) =>
        inserts.includes(id) ? (
          <Action
            key={id}
            confirm={`This will remove the ${id} tab from this character sheet.${id === 'Followers' ? ' All followers and their data will be permanently lost.' : ''}`}
            onPress={() => handleRemove(id)}
          >
            Remove {id}
          </Action>
        ) : (
          <Action key={id} onPress={() => up((c) => void (c.data.inserts ??= []).push(id))}>
            Add {id}
          </Action>
        ),
      )}
    </>
  );
}

/** The Revenant and the Ghost have the same parts, with keys of their own. */
const UNDEAD = {
  Revenant: {
    instinct: 'revenantInstinct',
    purpose: 'revenantPurpose',
    names: 'revenantPurposeName',
    marks: 'revenantConsequences',
    moves: REVENANT_MOVES,
    consequences: REVENANT_CONSEQUENCE_LABELS,
  },
  Ghost: {
    instinct: 'ghostInstinct',
    purpose: 'ghostPurpose',
    names: 'ghostPurposeName',
    marks: 'ghostConsequences',
    moves: GHOST_MOVES,
    consequences: GHOST_CONSEQUENCE_LABELS,
  },
} as const;
/** A consequence that another one opens. */
const NEEDS: Record<string, string> = { unstable: 'breakdown', insatiable: 'strange-appetites' };
const APPETITE = 'appetite:';

function Undead({ record, up, act, kind }: Pick<Props, 'record' | 'up' | 'act'> & { kind: keyof typeof UNDEAD }) {
  const f = record.data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  const keys = UNDEAD[kind];
  const marks = f[keys.marks] ?? {};
  const purpose = INSERT_PURPOSE_OPTIONS.find((o) => o.value === f[keys.purpose]);
  const handleAppetite = (v: string) =>
    edit((d) => {
      const next = (d[keys.marks] ??= {});
      for (const id of Object.keys(next)) if (id.startsWith(APPETITE)) delete next[id];
      next[APPETITE + v] = true;
    });
  return (
    <>
      <Name>Instinct (replaces playbook instinct)</Name>
      <Picks
        label={`Instinct of the ${kind}`}
        value={f[keys.instinct] ?? ''}
        onChange={(v) => edit((d) => void (d[keys.instinct] = v))}
        options={options(INSERT_INSTINCT_OPTIONS)}
      />
      <Name>Moves</Name>
      <Hint>You gain all of the following:</Hint>
      {keys.moves.map((move) => (
        <Move key={move.id} record={record} up={up} act={act} move={move} />
      ))}
      <Name>Terrible Purpose</Name>
      <Picks
        label="Terrible Purpose"
        value={purpose?.value ?? ''}
        onChange={(v) => edit((d) => void (d[keys.purpose] = v))}
        options={INSERT_PURPOSE_OPTIONS.map((o) => ({ value: o.value, label: o.label, text: <Book>{o.triggers.join('\n\n')}</Book> }))}
      />
      {purpose && (
        <Field
          label={purpose.namePrompt}
          placeholder={purpose.namePlaceholder}
          value={f[keys.names]?.[purpose.value] ?? ''}
          onChange={(v) => edit((d) => void ((d[keys.names] ??= {})[purpose.value] = v))}
        />
      )}
      <Name>Consequences</Name>
      <Hint>choose 1 to start; more as play demands</Hint>
      <Checks
        label={`Consequences of the ${kind}`}
        items={keys.consequences.map((x) => ({ ...x, off: !!NEEDS[x.id] && !marks[NEEDS[x.id]!] && 'Another consequence opens it' }))}
        marks={marks}
        update={(change) => edit((d) => change((d[keys.marks] ??= {})))}
      />
      {kind === 'Revenant' && marks['strange-appetites'] && (
        <Picks
          label="Strange Appetites: pick 1"
          value={STRANGE_APPETITE_PICKS.find((o) => marks[APPETITE + o.value])?.value ?? ''}
          onChange={handleAppetite}
          options={STRANGE_APPETITE_PICKS}
        />
      )}
      {kind === 'Ghost' && marks['poltergeist'] && (
        <Move
          record={record}
          up={up}
          act={act}
          move={POLTERGEIST_MOVE}
          uses={{ value: f.ghostPoltergeistFury ?? 0, onChange: (n) => edit((d) => void (d.ghostPoltergeistFury = n)) }}
        />
      )}
    </>
  );
}

function Thrall({ record, up, act }: Props) {
  const f = record.data.playbookFeatures ?? {};
  const edit = editFeatures(up);
  const favor = { value: f.thrallFavor ?? 0, onChange: (n: number) => edit((d) => void (d.thrallFavor = n)) };
  return (
    <>
      <Hint>
        The Thing Below that you called upon? The one that plucked your soul from the Last Door and hides you from the Pale Hunter? It owns
        you now.
      </Hint>
      <Field
        label="Your master's name and titles"
        placeholder="Name your master, along with any titles that you know…"
        value={f.thrallMaster ?? ''}
        onChange={(v) => edit((d) => void (d.thrallMaster = v))}
      />
      <Name>Instinct (replaces playbook instinct)</Name>
      <Picks
        label="Instinct of the Thrall"
        value={f.thrallInstinct ?? ''}
        onChange={(v) => edit((d) => void (d.thrallInstinct = v))}
        options={options(THRALL_INSTINCT_OPTIONS)}
      />
      <Name>Impulse</Name>
      <Hint>Ask the GM to choose 1, to represent your master&apos;s nature and will</Hint>
      <OrOwn
        label="Impulse"
        options={THRALL_IMPULSE_OPTIONS}
        value={f.thrallImpulse}
        own={f.thrallImpulseCustom}
        onChange={(v, own) => edit((d) => Object.assign(d, { thrallImpulse: v, thrallImpulseCustom: own }))}
      />
      <Name>Moves</Name>
      <Hint>You gain all of the following:</Hint>
      {THRALL_MOVES.map((move) => (
        <Move key={move.id} record={record} up={up} act={act} move={move} uses={move.id === 'thrall-favor' ? favor : undefined} />
      ))}
      <Name>Marks</Name>
      <Hint>
        When you first gain this insert, the GM will choose 1 Mark for you, based on your master&apos;s nature. Gain more when a move tells
        you.
      </Hint>
      {THRALL_MARK_DEFINITIONS.map((mark) => {
        const never = !!f.thrallMarksCrossedOff?.[mark.id];
        const pick = {
          on: !!f.thrallMarksGained?.[mark.id],
          why: never && 'Crossed off',
          onChange: (v: boolean) => edit((d) => void ((d.thrallMarksGained ??= {})[mark.id] = v)),
        };
        return [
          <Move key={mark.id} record={record} up={up} act={act} move={mark} pick={pick} />,
          <Check
            key={`${mark.id}-never`}
            selected={never}
            onChange={(v) => edit((d) => void ((d.thrallMarksCrossedOff ??= {})[mark.id] = v))}
          >
            Can never gain: {mark.name}
          </Check>,
        ];
      })}
    </>
  );
}

const Unknown = () => <EmptyState>This version cannot show the insert. Load the page again.</EmptyState>;

/** Each insert opens its own section. */
export const insertSections: Section<Sheet>[] = [
  {
    id: 'Revenant',
    title: 'Revenant',
    when: has('Revenant'),
    Body: ({ record, up, act }) => <Undead record={record} up={up} act={act} kind="Revenant" />,
  },
  {
    id: 'Ghost',
    title: 'Ghost',
    when: has('Ghost'),
    Body: ({ record, up, act }) => <Undead record={record} up={up} act={act} kind="Ghost" />,
  },
  { id: 'Thrall', title: 'Thrall', when: has('Thrall'), Body: Thrall },
  { id: 'Followers', title: 'Followers', when: has('Followers'), Body: part(() => import('./followers')) },
  { id: 'unknown', title: 'Other inserts', when: (c) => !!c.data.inserts?.some((id) => !IDS.includes(id)), Body: Unknown },
];
